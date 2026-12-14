// invite-client: lets Andy (admin) invite a new client from the portal.
// The portal never holds Supabase's secret key; only this function does, and it acts only
// after checking that the caller is signed in AND is an admin. Clients and visitors get 401/403.
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const publishable =
    (Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") && JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")!)["default"]) ||
    Deno.env.get("SUPABASE_ANON_KEY")!;
  const secret =
    (Deno.env.get("SUPABASE_SECRET_KEYS") && JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")!)["default"]) ||
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // 1. Who is calling? Use their own login, with normal privacy rules.
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Not signed in" }, 401);
  const asCaller = createClient(url, publishable, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await asCaller.auth.getUser();
  if (userErr || !userData?.user) return json({ error: "Not signed in" }, 401);

  // 2. Only an admin may invite.
  const { data: me } = await asCaller.from("profiles").select("role").eq("id", userData.user.id).single();
  if (me?.role !== "admin") return json({ error: "Not allowed" }, 403);

  // 3. Validate the request.
  let body: { email?: string; full_name?: string; redirect_to?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const email = String(body.email ?? "").trim().toLowerCase();
  const fullName = String(body.full_name ?? "").trim().slice(0, 120);
  const redirectTo = String(body.redirect_to ?? "");
  if (!EMAIL.test(email) || email.length > 254) return json({ error: "Please enter a valid email address." }, 400);
  if (!/^https:\/\/[^\s]+\/auth\/welcome(\?.*)?$/.test(redirectTo) && !/^http:\/\/localhost(:\d+)?\/auth\/welcome/.test(redirectTo))
    return json({ error: "Bad redirect" }, 400);

  // 4. Send the invitation (also re-sends one to an invited client who has not accepted yet).
  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    // first_name feeds the "Welcome to Bureau Twelve, {first name}." line in the invite email template.
    data: fullName ? { full_name: fullName, first_name: fullName.split(/\s+/)[0] } : undefined,
  });
  if (error) {
    const msg = /already been registered|already registered|exists/i.test(error.message)
      ? "This email already has an active login. The client can use “Forgot password?” on the sign-in page."
      : /not authorized/i.test(error.message)
        ? "Invitation emails can\u2019t reach client addresses until Bureau Twelve\u2019s email sender is set up."
        : /rate limit/i.test(error.message)
          ? "Too many emails sent in the last hour. Please try again a little later."
          : "The invitation could not be sent: " + error.message;
    return json({ error: msg }, 400);
  }
  return json({ id: data.user?.id ?? null });
});

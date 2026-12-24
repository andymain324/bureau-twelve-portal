// client-invitations: one-week invitations for new clients.
//
//   send    Andy only. Creates the login (first time) and emails the invitation.
//   check   Anyone holding a link: is it valid, expired or already used?
//   accept  Choose a password with a valid link. Works once.
//   renew   Exchange an expired link for a fresh one, emailed to the address on file.
//
// Deployed with verify_jwt off because clients are not signed in yet: `send` checks the caller is an
// admin itself; the others need the 256-bit key from the email. Only the key's hash is stored.
// The email goes out through Supabase Auth (same sender as before): the invite template links to
// {{ .RedirectTo }}, which is our own /auth/invitation page with the key.
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KEY = /^[A-Za-z0-9_-]{43}$/;
const MIN_PASSWORD = 10;
/** Invitations only ever link to the live portal or this project's own Vercel previews. */
const SITE = /^https:\/\/(clients\.bureautwelve\.com|bureau-twelve-portal[a-z0-9-]*-bureau-twelve\.vercel\.app)$/;

const newKey = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const hash = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

type Status = { client_id: string; state: "valid" | "expired" | "accepted" | "inactive"; email: string; full_name: string; can_renew: boolean };

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }

  const url = Deno.env.get("SUPABASE_URL")!;
  const publishable =
    (Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") && JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")!)["default"]) ||
    Deno.env.get("SUPABASE_ANON_KEY")!;
  const secret =
    (Deno.env.get("SUPABASE_SECRET_KEYS") && JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")!)["default"]) ||
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

  /** Email an invitation, then record it (so a failed email leaves any earlier link working). */
  async function invite(email: string, fullName: string, site: string, byClient: boolean) {
    const key = newKey();
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${site}/auth/invitation?k=${key}`,
      // first_name feeds the "Welcome to Bureau Twelve, {first name}." line in the email template.
      data: fullName ? { full_name: fullName, first_name: fullName.split(/\s+/)[0] } : undefined,
    });
    if (error || !data.user) {
      const m = error?.message ?? "";
      return {
        error: /already been registered|already registered|exists/i.test(m)
          ? "This email already has an active login. The client can use “Forgot password?” on the sign-in page."
          : /rate limit|seconds/i.test(m)
            ? "Too many emails sent just now. Please try again a little later."
            : "The invitation could not be sent. Please try again.",
      };
    }
    const { data: expires, error: issueErr } = await admin.rpc("invitation_issue", {
      p_client: data.user.id,
      p_hash: await hash(key),
      p_by_client: byClient,
    });
    if (issueErr) {
      console.error("invitation_issue", issueErr.message);
      return { error: "The invitation could not be recorded. Please send it again." };
    }
    return { id: data.user.id, expires_at: expires as string };
  }

  const action = String(body.action ?? "");
  const site = String(body.site ?? "");

  if (action === "send") {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Not signed in" }, 401);
    const asCaller = createClient(url, publishable, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: caller, error: callerErr } = await asCaller.auth.getUser();
    if (callerErr || !caller?.user) return json({ error: "Not signed in" }, 401);
    const { data: me } = await asCaller.from("profiles").select("role").eq("id", caller.user.id).single();
    if (me?.role !== "admin") return json({ error: "Not allowed" }, 403);

    const email = String(body.email ?? "").trim().toLowerCase();
    const fullName = String(body.full_name ?? "").trim().slice(0, 120);
    if (!EMAIL.test(email) || email.length > 254) return json({ error: "Please enter a valid email address." }, 400);
    if (!SITE.test(site)) return json({ error: "Bad site address" }, 400);
    const r = await invite(email, fullName, site, false);
    return r.error ? json({ error: r.error }, 400) : json(r);
  }

  if (!["check", "accept", "renew"].includes(action)) return json({ error: "Bad request" }, 400);
  const key = String(body.key ?? "");
  if (!KEY.test(key)) return json({ state: "unknown" });
  const keyHash = await hash(key);
  const { data: rows, error: statusErr } = await admin.rpc("invitation_status", { p_hash: keyHash });
  if (statusErr) {
    console.error("invitation_status", statusErr.message);
    return json({ error: "Unavailable" }, 500);
  }
  const s = (rows as Status[])[0];
  if (!s) return json({ state: "unknown" });
  const firstName = (s.full_name ?? "").trim().split(/\s+/)[0];

  if (action === "check") {
    // The email address is only shown while the link is live.
    return json({ state: s.state, first_name: firstName, ...(s.state === "valid" ? { email: s.email } : {}) });
  }

  if (action === "renew") {
    if (s.state !== "expired") return json({ state: s.state });
    // Asked again within moments: the fresh one is already on its way.
    if (!s.can_renew) return json({ state: "expired", sent: true });
    if (!SITE.test(site)) return json({ error: "Bad site address" }, 400);
    const r = await invite(s.email, s.full_name, site, true);
    return r.error ? json({ error: "Unavailable" }, 502) : json({ state: "expired", sent: true });
  }

  // accept
  if (s.state !== "valid") return json({ state: s.state });
  const password = String(body.password ?? "");
  if (password.length < MIN_PASSWORD || password.length > 72)
    return json({ state: "valid", problem: `Please use between ${MIN_PASSWORD} and 72 characters.` });
  const { data: clientId, error: claimErr } = await admin.rpc("invitation_claim", { p_hash: keyHash });
  if (claimErr) return json({ error: "Unavailable" }, 500);
  if (!clientId) return json({ state: "accepted" });
  const { error: pwErr } = await admin.auth.admin.updateUserById(clientId as string, { password, email_confirm: true });
  if (pwErr) {
    await admin.rpc("invitation_release", { p_hash: keyHash });
    return json({
      state: "valid",
      problem: /weak|pwned|leaked|password/i.test(pwErr.message) ? "Please choose a stronger password." : "That didn’t work. Please try again.",
    });
  }
  return json({ state: "accepted", email: s.email });
});

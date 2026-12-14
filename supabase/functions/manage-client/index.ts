// manage-client: lets Andy (admin) archive, restore or permanently delete a client account.
// Like invite-client, only this function holds the secret key, and it acts only after checking
// that the caller is signed in AND is an admin. It never touches an admin account.
//   archive: keep every record, block sign-in (login banned, profiles.archived_at set)
//   restore: lift the block
//   delete:  only for an archived client; removes their files, then the login (all records cascade)
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const BUCKETS = ["watch-files", "recommendation-photos", "wishlist-photos"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  // 2. Only an admin may do this.
  const { data: me } = await asCaller.from("profiles").select("role").eq("id", userData.user.id).single();
  if (me?.role !== "admin") return json({ error: "Not allowed" }, 403);

  // 3. Validate the request.
  let body: { action?: string; client_id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const action = String(body.action ?? "");
  const clientId = String(body.client_id ?? "");
  if (!["archive", "restore", "delete"].includes(action) || !UUID.test(clientId)) return json({ error: "Bad request" }, 400);

  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  // Profile reads/writes go through Andy's own login (admin rules apply); the secret key is used
  // only for the login itself and Storage. service_role has no table access in this project.
  const { data: target } = await asCaller.from("profiles").select("id, role, archived_at").eq("id", clientId).single();
  if (!target) return json({ error: "Client not found." }, 404);
  if (target.role !== "client") return json({ error: "Only client accounts can be archived or deleted." }, 400);

  if (action === "archive" || action === "restore") {
    const { error: banErr } = await admin.auth.admin.updateUserById(clientId, {
      ban_duration: action === "archive" ? "876000h" : "none",
    });
    if (banErr) return json({ error: "Could not update the login: " + banErr.message }, 400);
    const { error } = await asCaller
      .from("profiles")
      .update({ archived_at: action === "archive" ? new Date().toISOString() : null })
      .eq("id", clientId);
    if (error) return json({ error: "Could not update the client: " + error.message }, 400);
    return json({ ok: true });
  }

  // delete: archived clients only, so nothing is ever deleted in one click.
  if (!target.archived_at) return json({ error: "Archive this client first, then delete." }, 400);
  for (const bucket of BUCKETS) {
    const paths = await listAll(admin, bucket, clientId);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) return json({ error: "Could not remove files: " + error.message }, 400);
    }
  }
  const { error: delErr } = await admin.auth.admin.deleteUser(clientId);
  if (delErr) return json({ error: "Could not delete the login: " + delErr.message }, 400);
  return json({ ok: true });
});

// Every file under <folder>/ in a bucket, including sub-folders.
// deno-lint-ignore no-explicit-any
async function listAll(admin: any, bucket: string, folder: string): Promise<string[]> {
  const out: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 1000, offset });
    if (error || !data?.length) break;
    for (const item of data) {
      const path = `${folder}/${item.name}`;
      if (item.id) out.push(path);
      else out.push(...(await listAll(admin, bucket, path)));
    }
    if (data.length < 1000) break;
  }
  return out;
}

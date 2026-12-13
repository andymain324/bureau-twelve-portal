// Public Supabase settings come from environment variables (never hard-coded).
// NEXT_PUBLIC_ values are safe to expose: the publishable key only grants what
// the database privacy rules allow.
export function supabaseUrl() {
  const v = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!v) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL environment variable");
  return v;
}
export function supabaseKey() {
  const v = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!v) throw new Error("Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY environment variable");
  return v;
}

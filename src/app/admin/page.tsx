import { Wordmark } from "@/components/Monogram";
import { logout } from "@/app/login/actions";
import { requireAdmin } from "@/lib/auth";

// Placeholder until Screen 5 (admin dashboard) is built.
export default async function AdminHome() {
  await requireAdmin();
  return (
    <main className="min-h-screen bg-forest-950 p-10 text-cream-50">
      <Wordmark light />
      <p className="mt-10 font-serif text-2xl">Admin dashboard arrives in Screen 5.</p>
      <form action={logout}>
        <button className="mt-6 text-xs tracking-[0.2em] uppercase text-brass-300">Sign out</button>
      </form>
    </main>
  );
}

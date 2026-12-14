import { redirect } from "next/navigation";
import { Monogram } from "@/components/Monogram";
import { getCurrentProfile } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  if (await getCurrentProfile()) redirect("/");
  return (
    <main className="flex min-h-screen items-center justify-center bg-forest-950 px-6">
      <div className="w-full max-w-sm text-center">
        <Monogram size={72} className="mx-auto text-brass-400" />
        <h1 className="mt-6 text-3xl tracking-[0.2em] uppercase text-cream-50">Bureau Twelve</h1>
        <p className="mt-2 text-[0.65rem] tracking-[0.4em] uppercase text-brass-300">Private Client Portal</p>
        <div className="mx-auto my-10 h-px w-16 bg-brass-500/60" />
        <div className="text-left">
          <LoginForm />
        </div>
        <p className="mt-10 font-serif italic text-cream-50/50">By invitation only.</p>
      </div>
    </main>
  );
}

import { redirect } from "next/navigation";
import { FullLogo } from "@/components/Monogram";
import { getCurrentProfile } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  if (await getCurrentProfile()) redirect("/");
  return (
    <main className="flex min-h-screen items-center justify-center bg-forest-950 px-6">
      <div className="w-full max-w-sm text-center">
        <h1 className="sr-only">Bureau Twelve</h1>
        <FullLogo light width={300} className="mx-auto" />
        <p className="mt-8 text-[0.65rem] tracking-[0.45em] uppercase text-brass-300">Members&rsquo; Portal</p>
        <div className="mx-auto my-10 h-px w-16 bg-brass-400/50" />
        <div className="text-left">
          <LoginForm />
        </div>
        <p className="mt-10 font-serif italic text-cream-50/50">By invitation only.</p>
      </div>
    </main>
  );
}

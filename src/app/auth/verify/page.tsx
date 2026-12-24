import { redirect } from "next/navigation";
import { FullLogo } from "@/components/Monogram";
import { logout } from "@/app/login/actions";
import { createClient } from "@/lib/supabase/server";
import { VerifyForm } from "./VerifyForm";

/** Second step of sign-in, for people who have turned on two-step sign-in. */
export default async function VerifyPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/login");
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!(aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2")) redirect("/");
  return (
    <main className="flex min-h-screen items-center justify-center bg-forest-950 px-6">
      <div className="w-full max-w-sm text-center">
        <h1 className="sr-only">Bureau Twelve</h1>
        <FullLogo light width={300} className="mx-auto" />
        <p className="mt-8 text-[0.72rem] tracking-[0.45em] uppercase text-brass-300">Private Client Suite</p>
        <div className="mx-auto my-10 h-px w-16 bg-brass-400/50" />
        <p className="mb-8 font-serif text-lg text-cream-50/85">One more step. Please enter the 6-digit code from your authenticator app.</p>
        <div className="text-left">
          <VerifyForm />
        </div>
        <form action={logout} className="mt-10">
          <button className="text-[0.72rem] tracking-[0.18em] uppercase text-cream-50/75 hover:text-cream-50">Sign out</button>
        </form>
      </div>
    </main>
  );
}

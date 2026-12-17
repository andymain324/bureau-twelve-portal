import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { TwoStepPanel } from "@/components/TwoStepPanel";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";

export default async function AdminAccountPage() {
  const me = await requireAdmin();
  const { data: factors } = await (await createClient()).auth.mfa.listFactors();
  const twoStep = (factors?.totp?.length ?? 0) > 0;
  return (
    <div>
      <section className="mb-12">
        <div className="eyebrow">Your account</div>
        <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">{me.full_name || "Andy"}</h1>
        <p className="mt-2 text-sm text-ink-soft">Signed in as {me.email}</p>
      </section>
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <ChangePasswordForm />
        <TwoStepPanel enabled={twoStep} />
      </div>
    </div>
  );
}

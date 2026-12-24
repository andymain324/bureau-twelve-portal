import Link from "next/link";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { EmailUpdatesToggle } from "@/components/EmailUpdatesToggle";
import { TwoStepPanel } from "@/components/TwoStepPanel";
import { createClient } from "@/lib/supabase/server";
import { requireClient } from "@/lib/auth";

export default async function AccountPage() {
  const me = await requireClient();
  const { data: factors } = await (await createClient()).auth.mfa.listFactors();
  const twoStep = (factors?.totp?.length ?? 0) > 0;
  return (
    <div>
      <section className="mb-12">
        <div className="eyebrow">Your account</div>
        <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">{me.full_name || "Your account"}</h1>
        <p className="mt-2 text-sm text-ink-soft">Signed in as {me.email}</p>
      </section>
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <ChangePasswordForm />
        <div className="space-y-8">
          <TwoStepPanel enabled={twoStep} />
          <EmailUpdatesToggle initial={me.email_updates !== false} />
        </div>
      </div>
      <p className="mt-8 max-w-md text-sm text-ink-soft">
        To change your email or contact details, please <Link href="/contact" className="border-b border-brass-400/50 hover:text-ink">let Andy know</Link>.
      </p>
      <p className="mt-3 text-sm text-ink-soft">
        New here? <Link href="/?tour=1" className="border-b border-brass-400/50 hover:text-ink">Take the tour again</Link>.
      </p>
    </div>
  );
}

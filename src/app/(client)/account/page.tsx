import Link from "next/link";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { requireClient } from "@/lib/auth";

export default async function AccountPage() {
  const me = await requireClient();
  return (
    <div>
      <section className="mb-12">
        <div className="eyebrow">Your account</div>
        <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">{me.full_name || "Your account"}</h1>
        <p className="mt-2 text-sm text-ink-soft">Signed in as {me.email}</p>
      </section>
      <ChangePasswordForm />
      <p className="mt-8 max-w-md text-sm text-ink-soft">
        To change your email or contact details, please <Link href="/contact" className="border-b border-brass-400/50 hover:text-ink">let Andy know</Link>.
      </p>
    </div>
  );
}

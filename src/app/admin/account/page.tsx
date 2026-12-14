import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { requireAdmin } from "@/lib/auth";

export default async function AdminAccountPage() {
  const me = await requireAdmin();
  return (
    <div>
      <section className="mb-12">
        <div className="eyebrow">Your account</div>
        <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">{me.full_name || "Andy"}</h1>
        <p className="mt-2 text-sm text-ink-soft">Signed in as {me.email}</p>
      </section>
      <ChangePasswordForm />
    </div>
  );
}

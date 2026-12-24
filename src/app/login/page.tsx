import { redirect } from "next/navigation";
import { FullLogo } from "@/components/Monogram";
import { getCurrentProfile } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const inactive = (await searchParams).inactive;
  const me = await getCurrentProfile();
  if (me && !me.archived_at) redirect("/");
  return (
    <main className="flex min-h-screen items-center justify-center bg-forest-950 px-6">
      <div className="w-full max-w-sm text-center">
        <h1 className="sr-only">Bureau Twelve</h1>
        <FullLogo light width={300} className="mx-auto" />
        <p className="mt-8 text-[0.72rem] tracking-[0.45em] uppercase text-brass-300">Private Client Suite</p>
        <div className="mx-auto my-10 h-px w-16 bg-brass-400/50" />
        {inactive && (
          <p className="mb-8 text-sm text-cream-50/80">This suite is no longer active. Please get in touch with us.</p>
        )}
        <div className="text-left">
          <LoginForm />
        </div>
        <p className="mt-10 font-serif italic text-cream-50/75">By invitation only.</p>
      </div>
    </main>
  );
}

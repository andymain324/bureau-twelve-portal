import type { Metadata } from "next";
import Link from "next/link";
import { invitationCall } from "@/lib/invitations";
import { AuthShell, authButton } from "../AuthShell";
import { AcceptForm, ExpiredInvitation } from "./InvitationForms";

// The link carries a private key: never pass it on to another site.
export const metadata: Metadata = { referrer: "no-referrer" };

function Notice({ title, children, href = "/login", action = "Sign in" }: { title: string; children: React.ReactNode; href?: string; action?: string }) {
  return (
    <div className="text-center">
      <h2 className="font-serif text-2xl text-cream-50">{title}</h2>
      <p className="mt-4 text-base leading-relaxed text-cream-50/80">{children}</p>
      <Link href={href} className={`${authButton} mt-10 block text-center`}>
        {action}
      </Link>
    </div>
  );
}

/** Where the invitation email lands. Opening the page uses nothing up, so email scanners can't spoil the link. */
export default async function InvitationPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const k = (await searchParams).k;
  const key = typeof k === "string" ? k : "";
  const r = await invitationCall({ action: "check", key });
  return (
    <AuthShell>
      {r.state === "valid" ? (
        <AcceptForm invitation={key} firstName={r.first_name ?? ""} email={r.email ?? ""} />
      ) : r.state === "expired" ? (
        <ExpiredInvitation invitation={key} firstName={r.first_name ?? ""} />
      ) : r.state === "accepted" ? (
        <Notice title="Your suite is already open">You have already chosen a password. Sign in with your email to continue.</Notice>
      ) : r.state === "unavailable" ? (
        <Notice title="One moment, please" href={`/auth/invitation?k=${encodeURIComponent(key)}`} action="Try again">
          We couldn&rsquo;t check your invitation just now.
        </Notice>
      ) : (
        <Notice title="We don’t recognise this link">
          It may have been cut short by your email app. Try opening it from the email again, or get in touch with us.
        </Notice>
      )}
    </AuthShell>
  );
}

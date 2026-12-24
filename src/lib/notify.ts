import "server-only";

// Quiet email notes to a client when something new is waiting in their suite.
// Sent through Resend (the same account and domain as the invitation emails), using
// RESEND_API_KEY from Vercel. Deliberately discreet: the email never contains a price, a
// description of the piece or any other detail; it only invites them to sign in.

export type NoticeKind = "recommendation" | "cash_offer" | "grail";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://clients.bureautwelve.com").replace(/\/$/, "");
const FROM = process.env.NOTIFY_FROM || "Bureau Twelve <no-reply@bureautwelve.com>";

const COPY: Record<NoticeKind, { subject: string; preheader: string; heading: string; body: string; button: string; path: string }> = {
  recommendation: {
    subject: "A piece selected for you",
    preheader: "We have selected a piece with you in mind.",
    heading: "A piece selected for you",
    body: "We&rsquo;ve come across a piece we think suits your collection, and we&rsquo;ve set it aside in your suite with a note on why. Have a look when you have a moment.",
    button: "View Selected For Me",
    path: "/selected",
  },
  cash_offer: {
    subject: "Your cash offer is ready",
    preheader: "Your cash offer is waiting in your suite.",
    heading: "Your cash offer is ready",
    body: "We&rsquo;ve posted a firm cash offer on one of your pieces. It is paid immediately, with no fees and no waiting for a buyer. The details, and how long the offer stands, are in your suite.",
    button: "View my collection",
    path: "/collection",
  },
  grail: {
    subject: "A note about your Grail",
    preheader: "There is news of the watch you are waiting for.",
    heading: "A note about your Grail",
    body: "We&rsquo;ve left you a note about the watch you are waiting for. It is in your suite when you have a moment.",
    button: "Read the note",
    path: "/wishlist/grail",
  },
};

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY?.trim());

/** Where Andy hears about client activity. Also the reply-to on client emails. */
const andyEmail = () => process.env.ANDY_EMAIL?.trim() || null;

async function send(message: { to: string; subject: string; html: string; text: string; reply_to?: string }) {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { sent: false, reason: "RESEND_API_KEY is not set" };
  try {
    const { to, ...rest } = message;
    const res = await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], ...rest }),
    });
    if (!res.ok) {
      console.error("email failed", res.status, await res.text().catch(() => ""));
      return { sent: false, reason: `Resend answered ${res.status}` };
    }
    return { sent: true as const };
  } catch (err) {
    console.error("email failed", err);
    return { sent: false, reason: "network" };
  }
}

/** A short email to Andy the moment a client gets in touch, e.g. "Eleanor Ashby asked for a cash offer".
 *  Says who and what kind; the details stay in the portal. Never throws. */
export async function alertAndy(client: string, did: string) {
  const to = andyEmail();
  if (!to) return { sent: false, reason: "ANDY_EMAIL is not set" };
  const line = `${client} ${did}.`.replace(/[\r\n]+/g, " ");
  return send({
    to,
    subject: line.slice(0, 150),
    text: `${line}\n\nOpen the portal: ${SITE}/admin`,
    html: `<p style="font-family:Georgia,serif;font-size:18px;color:#141412;">${esc(line)}</p><p style="font-family:Helvetica,Arial,sans-serif;font-size:14px;"><a href="${SITE}/admin" style="color:#7a5d42;">Open the portal</a></p>`,
  });
}

/** Send one notice. Never throws: a failed email must not undo Andy's work in the portal. */
export async function sendClientNotice(to: { email: string; full_name: string | null }, kind: NoticeKind) {
  const c = COPY[kind];
  const first = (to.full_name ?? "").trim().split(/\s+/)[0];
  return send({
    to: to.email,
    ...(andyEmail() ? { reply_to: andyEmail()! } : {}),
    subject: c.subject,
    html: html(c, first),
    text: `${first ? `${first},\n\n` : ""}${plain(c.body)}\n\n${c.button}: ${SITE}${c.path}\n\nBureau Twelve Timepieces\n\nYou can turn these emails off on your Account page in the Private Client Suite.`,
  });
}

const plain = (s: string) => s.replace(/&rsquo;/g, "\u2019").replace(/&[a-z]+;/g, "");
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] as string);

function html(c: (typeof COPY)[NoticeKind], first: string) {
  const serif = "'Libre Baskerville',Baskerville,Georgia,'Times New Roman',serif";
  const sans = "'Helvetica Neue',Helvetica,Arial,sans-serif";
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>Bureau Twelve</title></head>
<body style="margin:0;padding:0;background:#f7f1e5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${c.preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f1e5;"><tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
  <tr><td align="center" style="background:#12322a;padding:40px 24px 34px;">
    <img src="${SITE}/brand/logo-light.png" width="200" alt="Bureau Twelve · Luxury Timepieces" style="display:block;width:200px;max-width:70%;height:auto;border:0;">
  </td></tr>
  <tr><td style="background:#fcf9f3;padding:48px 44px 40px;font-family:${sans};color:#141412;">
    <p style="margin:0 0 18px;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#7a5d42;">Private Client Suite</p>
    <h1 style="margin:0 0 28px;font-family:${serif};font-weight:400;font-size:28px;line-height:1.3;color:#141412;">${c.heading}${first ? `, ${esc(first)}` : ""}.</h1>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.75;color:#3a3833;">${c.body}</p>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:34px 0 34px;"><tr><td style="background:#12322a;">
      <a href="${SITE}${c.path}" style="display:inline-block;padding:16px 34px;font-family:${sans};font-size:12px;letter-spacing:2.5px;text-transform:uppercase;color:#fcf9f3;text-decoration:none;">${c.button} &rarr;</a>
    </td></tr></table>
    <p style="margin:0;font-family:${serif};font-size:17px;color:#141412;">Bureau Twelve Timepieces</p>
  </td></tr>
  <tr><td align="center" style="padding:26px 24px 0;font-family:${sans};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#a98e70;">Bureau Twelve &middot; Luxury Timepieces</td></tr>
  <tr><td align="center" style="padding:8px 24px 0;font-family:${sans};font-size:12px;line-height:1.6;color:#a98e70;">
    You can turn these emails off on your <a href="${SITE}/account" style="color:#a98e70;">Account page</a>.
  </td></tr>
</table></td></tr></table>
</body></html>`;
}

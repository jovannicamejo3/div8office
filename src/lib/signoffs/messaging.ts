import "server-only";

// Email via Resend's REST API; text via Twilio (off until A2P 10DLC is approved).
// Missing configuration never throws: the result says why nothing was sent,
// and callers log that next to the attempt.

export type SendResult = { ok: true; id: string | null } | { ok: false; reason: string };

export type Attachment = { filename: string; content: Buffer };

export const emailConfigured = () => !!process.env.RESEND_API_KEY && !!process.env.RESEND_FROM;
export const textingEnabled = () =>
  process.env.TWILIO_ENABLED === "true" && !!process.env.TWILIO_ACCOUNT_SID && !!process.env.TWILIO_AUTH_TOKEN && !!process.env.TWILIO_FROM;

export async function sendEmail(msg: { to: string[]; subject: string; html: string; text: string; attachments?: Attachment[]; replyTo?: string }): Promise<SendResult> {
  const to = [...new Set(msg.to.map((t) => t.trim()).filter(Boolean))];
  if (!to.length) return { ok: false, reason: "No email address." };
  if (!emailConfigured()) return { ok: false, reason: "Email isn't set up yet (RESEND_API_KEY / RESEND_FROM missing)." };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM,
        to,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        reply_to: msg.replyTo ?? process.env.OFFICE_EMAIL?.split(",")[0]?.trim() ?? undefined,
        attachments: msg.attachments?.map((a) => ({ filename: a.filename, content: a.content.toString("base64") })),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) return { ok: false, reason: `Resend refused it (${res.status}): ${body.message ?? "unknown error"}` };
    return { ok: true, id: body.id ?? null };
  } catch (e) {
    return { ok: false, reason: `Couldn't reach Resend: ${(e as Error).message}` };
  }
}

export async function sendText(to: string, body: string): Promise<SendResult> {
  if (!textingEnabled()) return { ok: false, reason: "Texting is off until Twilio A2P 10DLC registration is approved." };
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: process.env.TWILIO_FROM!, Body: body }),
    });
    const json = (await res.json().catch(() => ({}))) as { sid?: string; message?: string };
    if (!res.ok) return { ok: false, reason: `Twilio refused it (${res.status}): ${json.message ?? "unknown error"}` };
    return { ok: true, id: json.sid ?? null };
  } catch (e) {
    return { ok: false, reason: `Couldn't reach Twilio: ${(e as Error).message}` };
  }
}

export const officeEmails = () => (process.env.OFFICE_EMAIL ?? "").split(",").map((s) => s.trim()).filter(Boolean);

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Plain, readable branded email body. */
export function emailHtml(opts: { heading: string; paragraphs: string[]; button?: { label: string; url: string }; pixelUrl?: string; footer?: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f4;font-family:Arial,Helvetica,sans-serif;color:#222">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-top:4px solid #FF8200">
<tr><td style="padding:24px 28px 8px;font-size:12px;letter-spacing:.12em;color:#FF8200;font-weight:bold">DIVISION EIGHT WINDOWS &amp; DOORS</td></tr>
<tr><td style="padding:0 28px;font-size:20px;font-weight:bold;color:#111">${esc(opts.heading)}</td></tr>
${opts.paragraphs.map((p) => `<tr><td style="padding:12px 28px 0;font-size:15px;line-height:1.5;color:#333">${esc(p)}</td></tr>`).join("")}
${opts.button ? `<tr><td style="padding:22px 28px 4px"><a href="${esc(opts.button.url)}" style="display:inline-block;background:#FF8200;color:#000;font-weight:bold;text-decoration:none;padding:14px 22px">${esc(opts.button.label)}</a></td></tr><tr><td style="padding:6px 28px 0;font-size:12px;color:#777">Or open this link: ${esc(opts.button.url)}</td></tr>` : ""}
<tr><td style="padding:22px 28px 24px;font-size:12px;color:#777">${esc(opts.footer ?? "Division Eight Windows & Doors · Miami, Florida")}</td></tr>
</table>${opts.pixelUrl ? `<img src="${esc(opts.pixelUrl)}" width="1" height="1" alt="" style="display:block">` : ""}</td></tr></table></body></html>`;
}

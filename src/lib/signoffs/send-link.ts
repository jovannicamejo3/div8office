import "server-only";
import { loadSheet } from "./data";
import { emailHtml, sendEmail } from "./messaging";
import { sheetNumber } from "./model";
import { appUrl, tokenFor } from "./tokens";

/** The signing-link email (first send and reminders), with an open pixel. */
export async function emailSigningLink(sheetId: string, number: number, to: { name: string; email: string }, token: string, deadline: string, reminder: boolean) {
  const base = await appUrl();
  const url = `${base}/s/${token}`;
  const pixel = `${base}/api/signoffs/open/${tokenFor("open", sheetId)}?k=sheet`;
  const bundle = await loadSheet(sheetId);
  const tplName = bundle?.template.name ?? "Sign-off sheet";
  const deadlineText = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", dateStyle: "long" }).format(new Date(`${deadline}T12:00:00Z`));
  return sendEmail({
    to: [to.email],
    subject: `${reminder ? "Reminder: " : ""}Please sign ${sheetNumber(number)} · ${tplName}`,
    text: `${to.name}, please review and sign ${tplName} ${sheetNumber(number)}: ${url}\nIf it isn't signed, or disputed in writing listing specific items, by ${deadlineText}, the work listed is considered accepted.`,
    html: emailHtml({
      heading: `${reminder ? "Reminder: " : ""}please sign ${sheetNumber(number)}`,
      paragraphs: [
        `${to.name}, Division Eight Windows & Doors sent you ${tplName} ${sheetNumber(number)} to review and sign. The link opens only this sheet; no account is needed.`,
        `You can sign it, or dispute specific items in writing. If it isn't signed or disputed by ${deadlineText}, the work listed is considered accepted (clause 5 of the terms on the sheet).`,
      ],
      button: { label: "Review and sign", url },
      pixelUrl: pixel,
    }),
  });
}


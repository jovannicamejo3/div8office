import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sheetNumber, SIGN_METHOD_LABEL, type SignMethod } from "./model";
import { assertEditable, signBlockers, unexplainedChecklistItems } from "./rules";
import { audit, getJobSetup, getSheetRow, loadSheet, logEvent, toDraft, toSignatureViews } from "./data";
import { emailHtml, officeEmails, sendEmail } from "./messaging";
import { renderSheetPdf } from "./pdf";
import { sha256 } from "./tokens";
import { auditLines, buildPaper, type SignatureStrokes } from "./view";

export class SignError extends Error {}

export type SignInput = {
  sheetId: string;
  method: SignMethod;
  signerName: string;
  signerRole?: string;
  contact: string | null;
  strokes: SignatureStrokes;
  termsAccepted: boolean;
  roomsAccepted: string[]; // room ids (GC phone walk)
  notes?: string; // the GC may add to notes on the Sign step
  ip: string | null;
  userAgent: string | null;
  actor: string; // who pressed the button, for the audit log
};

/**
 * Sign and lock: re-checks every rule on the server, stores the signature,
 * prints the PDF (marks and signature burned in), stores it with its SHA-256,
 * locks the sheet in one update, then emails the PDF and logs it all.
 */
export async function signAndLock(input: SignInput) {
  const db = supabaseAdmin();
  const before = await loadSheet(input.sheetId);
  if (!before) throw new SignError("Sheet not found.");
  assertEditable(before.sheet);

  if (input.notes !== undefined && input.notes !== before.sheet.notes) {
    const { error } = await db.from("sheets").update({ notes: input.notes.slice(0, 5000) }).eq("id", input.sheetId);
    if (error) throw new SignError(error.message);
  }

  const def = before.template.definition;
  const unexplained = unexplainedChecklistItems(def.checklist.length, before.sheet.checklist, before.issues).length;
  const strokeCount = input.strokes.strokes.filter((s) => s.length > 0).length;
  const blockers = signBlockers({
    signerName: input.signerName,
    signatureStrokeCount: strokeCount,
    termsAccepted: input.termsAccepted,
    unexplainedCount: before.sheet.sections.includes("checklist") ? unexplained : 0,
    status: before.sheet.status,
  });
  if (blockers.length) throw new SignError(blockers.join(" "));

  const setup = await getJobSetup(before.sheet.job_id);
  if (!setup) throw new SignError("Job not found.");
  const roomName = new Map(setup.rooms.map((r) => [r.id, r.name]));
  const signedAt = new Date().toISOString();

  const sig = await db
    .from("signatures")
    .insert({
      sheet_id: input.sheetId,
      signer_name: input.signerName.trim().slice(0, 120),
      signer_role: input.signerRole ?? "GC superintendent",
      contact: input.contact?.trim().slice(0, 200) || null,
      method: input.method,
      strokes: input.strokes,
      rooms_accepted: input.roomsAccepted,
      terms_accepted: true,
      ip: input.ip,
      user_agent: input.userAgent,
      signed_at: signedAt,
    })
    .select("id")
    .single();
  if (sig.error) throw new SignError(sig.error.message);

  const bundle = (await loadSheet(input.sheetId))!;
  const draft = { ...toDraft(bundle), lockedAt: signedAt };
  const lines = auditLines({
    signer: input.signerName.trim(),
    contact: input.contact,
    signedAt,
    method: input.method,
    ip: input.ip,
    userAgent: input.userAgent,
    roomsAccepted: input.roomsAccepted.map((id) => roomName.get(id) ?? id),
    markCount: bundle.marks.length,
    termsVersion: bundle.terms.version,
    templateName: bundle.template.name,
    templateVersion: bundle.template.version,
  });
  const model = buildPaper({ setup, template: bundle.template, terms: bundle.terms, draft, signatures: toSignatureViews(bundle.signatures), audit: lines });

  let pdf: Buffer;
  try {
    pdf = await renderSheetPdf(model);
  } catch (e) {
    // Leave the sheet unlocked (signature kept) so signing can be retried.
    await db.from("signatures").delete().eq("id", sig.data.id);
    throw new SignError(`Couldn't build the PDF, so the sheet was not locked: ${(e as Error).message}`);
  }
  const hash = sha256(pdf);
  const pdfPath = `${before.sheet.job_id}/${sheetNumber(before.sheet.number)}-${signedAt.slice(0, 10)}-${hash.slice(0, 8)}.pdf`;
  const up = await db.storage.from("signoff-pdfs").upload(pdfPath, pdf, { contentType: "application/pdf", upsert: false });
  if (up.error) {
    await db.from("signatures").delete().eq("id", sig.data.id);
    throw new SignError(`Couldn't store the PDF, so the sheet was not locked: ${up.error.message}`);
  }

  // The lock: one update. After this the database refuses any change.
  const lock = await db
    .from("sheets")
    .update({ status: "signed", method: input.method, locked_at: signedAt, pdf_path: pdfPath, pdf_sha256: hash })
    .eq("id", input.sheetId)
    .in("status", ["draft", "sent"])
    .select("id");
  if (lock.error || !lock.data?.length) throw new SignError(`Couldn't lock the sheet: ${lock.error?.message ?? "it changed while signing"}`);

  await db.from("sign_links").update({ used_at: signedAt }).eq("sheet_id", input.sheetId).is("used_at", null).is("revoked_at", null);

  const roomsAccepted = input.roomsAccepted.map((id) => roomName.get(id) ?? id);
  await logEvent(input.sheetId, "signed", {
    actor: input.signerName,
    ip: input.ip,
    userAgent: input.userAgent,
    detail: { method: input.method, contact: input.contact, roomsAccepted, marks: bundle.marks.length, pdfSha256: hash },
  });
  await audit(input.sheetId, "sheet.signed", {
    actor: input.actor,
    ip: input.ip,
    userAgent: input.userAgent,
    detail: {
      signer: input.signerName,
      contact: input.contact,
      signedAt,
      method: input.method,
      roomsAccepted,
      markCount: bundle.marks.length,
      pdfPath,
      pdfSha256: hash,
      templateVersion: bundle.template.version,
      termsVersion: bundle.terms.version,
    },
  });

  const gcEmail = [input.contact, before.sheet.sent_to?.email].find((c) => c && c.includes("@")) ?? null;
  await emailPdf(input.sheetId, model.number, model.templateName, setup.job.name, pdf, gcEmail, `Signed by ${input.signerName} ${SIGN_METHOD_LABEL[input.method].toLowerCase()}.`);
  return { number: model.number, pdfSha256: hash };
}

async function emailPdf(sheetId: string, number: string, templateName: string, jobName: string, pdf: Buffer, gcEmail: string | null, line: string) {
  const to = [...(gcEmail ? [gcEmail] : []), ...officeEmails()];
  const result = await sendEmail({
    to,
    subject: `${number} ${templateName} · ${jobName}`,
    text: `${templateName} ${number} for ${jobName}. ${line} The locked PDF is attached.`,
    html: emailHtml({ heading: `${number} is locked`, paragraphs: [`${templateName} for ${jobName}.`, line, "The locked PDF is attached for your records."] }),
    attachments: [{ filename: `${number}.pdf`, content: pdf }],
  });
  await logEvent(sheetId, "pdf_emailed", { detail: result.ok ? { to, id: result.id } : { to, notSent: result.reason } });
}

/**
 * No signature and no written dispute within 5 business days: lock the sheet
 * as Deemed accepted, with the email log printed in its audit trail.
 */
export async function deemAccepted(sheetId: string, todayIso: string) {
  const db = supabaseAdmin();
  const row = await getSheetRow(sheetId);
  if (!row || row.status !== "sent") return { skipped: "not waiting" };
  const bundle = (await loadSheet(sheetId))!;
  const setup = await getJobSetup(row.job_id);
  if (!setup) return { skipped: "job missing" };
  const events = (await db.from("sheet_events").select("kind, created_at, detail, actor").eq("sheet_id", sheetId).order("created_at")).data ?? [];
  const fmt = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  const LABEL: Record<string, string> = {
    sent: "Emailed for signature",
    email_opened: "Email opened",
    link_opened: "Signing link opened",
    reminder: "Reminder sent",
    disputed: "Disputed in writing",
  };
  const log = events.filter((e) => LABEL[e.kind]).map((e) => `${fmt(e.created_at)}: ${LABEL[e.kind]}${e.actor ? ` (${e.actor})` : ""}.`);
  const lockedAt = new Date().toISOString();
  const lines = [
    `Deemed accepted on ${todayIso}: emailed to ${row.sent_to?.name ?? "the GC"}${row.sent_to?.email ? ` (${row.sent_to.email})` : ""} on ${row.sent_at ? fmt(row.sent_at) : "?"}; not signed and not disputed in writing within 5 business days (deadline ${row.deadline_at}). Reason not signed on site: ${row.reason_unsigned ?? "not given"}.`,
    ...log,
    "Accepted under clause 5 of the acceptance terms. The PDF's SHA-256 fingerprint is recorded with this sheet.",
  ];
  const model = buildPaper({ setup, template: bundle.template, terms: bundle.terms, draft: { ...toDraft(bundle), lockedAt }, audit: lines });
  const pdf = await renderSheetPdf(model);
  const hash = sha256(pdf);
  const pdfPath = `${row.job_id}/${sheetNumber(row.number)}-${todayIso}-deemed-${hash.slice(0, 8)}.pdf`;
  const up = await db.storage.from("signoff-pdfs").upload(pdfPath, pdf, { contentType: "application/pdf", upsert: false });
  if (up.error) throw new Error(up.error.message);
  const lock = await db
    .from("sheets")
    .update({ status: "deemed_accepted", locked_at: lockedAt, pdf_path: pdfPath, pdf_sha256: hash })
    .eq("id", sheetId)
    .eq("status", "sent")
    .select("id");
  if (lock.error) throw new Error(lock.error.message);
  if (!lock.data?.length) return { skipped: "changed meanwhile" };
  await db.from("sign_links").update({ revoked_at: lockedAt }).eq("sheet_id", sheetId).is("used_at", null).is("revoked_at", null);
  await logEvent(sheetId, "deemed_accepted", { detail: { deadline: row.deadline_at, pdfSha256: hash }, dedupeKey: `deemed:${sheetId}` });
  await audit(sheetId, "sheet.deemed_accepted", { actor: "scheduler", detail: { deadline: row.deadline_at, pdfPath, pdfSha256: hash } });
  await emailPdf(sheetId, model.number, model.templateName, setup.job.name, pdf, row.sent_to?.email ?? null, "Deemed accepted: no signature or written dispute within 5 business days.");
  return { locked: true, number: model.number };
}


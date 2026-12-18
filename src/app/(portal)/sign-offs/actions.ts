"use server";

import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { requireSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { deemedAcceptanceDate } from "@/lib/signoffs/business-days";
import { audit, getCurrentTemplates, getSheetRow, getTemplate, loadSheet, logEvent, signedUrls } from "@/lib/signoffs/data";
import { signAndLock, SignError } from "@/lib/signoffs/finalize";
import { emailHtml, sendEmail, sendText, textingEnabled } from "@/lib/signoffs/messaging";
import { emailSigningLink } from "@/lib/signoffs/send-link";
import { SECTION_LIBRARY, sheetNumber, UNSIGNED_REASONS, type Issue, type SectionKey, type Stroke } from "@/lib/signoffs/model";
import { assertEditable, SheetLockedError } from "@/lib/signoffs/rules";
import { appUrl, newToken, requestInfo, tokenFor } from "@/lib/signoffs/tokens";
import type { SheetExtra, SignatureStrokes } from "@/lib/signoffs/view";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (e: unknown): { ok: false; error: string } => ({
  ok: false,
  error: e instanceof SheetLockedError || e instanceof SignError ? e.message : `Something went wrong: ${(e as Error).message}`,
});

const SECTION_KEYS = new Set(SECTION_LIBRARY.map((s) => s.key));
const STATUS = new Set(["installed", "punch", "not_ready"]);
const PROBLEMS = new Set(["damaged", "missing_piece", "wont_operate", "other"]);
const CAUSES = new Set(["our_install", "other_trade", "manufacturer", "not_sure"]);
const NEXT = new Set(["repair_on_site", "order_part", "replace_unit", "gc_or_other_trade"]);
const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{36}$/i.test(s);

async function editableSheet(sheetId: string) {
  if (!isUuid(sheetId)) throw new Error("Bad sheet id.");
  const row = await getSheetRow(sheetId);
  if (!row) throw new Error("Sheet not found.");
  assertEditable(row);
  return row;
}

// ---------- Create and edit drafts ----------

export async function createSheet(jobId: string, templateId: string) {
  const session = await requireSession();
  if (!isUuid(jobId) || !isUuid(templateId)) throw new Error("Bad request.");
  const tpl = await getTemplate(templateId);
  const { data, error } = await supabaseAdmin()
    .from("sheets")
    .insert({ job_id: jobId, template_id: tpl.id, terms_version: tpl.terms_version, sections: tpl.definition.sections, created_by_key: session.keyId })
    .select("id, number")
    .single();
  if (error) throw new Error(error.message);
  await logEvent(data.id, "created", { actor: session.name, detail: { template: tpl.name, version: tpl.version } });
  redirect(`/sign-offs/${jobId}?sheet=${data.id}&step=area`);
}

/** Switch template: takes that template's current version, terms and default sections. */
export async function setTemplate(sheetId: string, templateId: string): Promise<ActionResult<{ sections: SectionKey[] }>> {
  try {
    await requireSession();
    await editableSheet(sheetId);
    const tpl = (await getCurrentTemplates()).find((t) => t.id === templateId);
    if (!tpl) throw new Error("Template not found.");
    const { error } = await supabaseAdmin()
      .from("sheets")
      .update({ template_id: tpl.id, terms_version: tpl.terms_version, sections: tpl.definition.sections })
      .eq("id", sheetId);
    if (error) throw new Error(error.message);
    return { ok: true, sections: tpl.definition.sections };
  } catch (e) {
    return fail(e);
  }
}

export type DraftPatch = {
  sections?: SectionKey[];
  area?: { floorIds: string[]; roomIds: string[] };
  opening_statuses?: Record<string, string>;
  checklist?: Record<string, boolean>;
  notes?: string;
  extra?: SheetExtra;
};

/** Autosave for the builder. Validates shapes; the database refuses locked sheets. */
export async function saveDraft(sheetId: string, patch: DraftPatch): Promise<ActionResult> {
  try {
    await requireSession();
    await editableSheet(sheetId);
    const update: Record<string, unknown> = {};
    if (patch.sections) {
      const s = patch.sections.filter((k) => SECTION_KEYS.has(k));
      update.sections = [...new Set(s)];
    }
    if (patch.area) update.area = { floorIds: patch.area.floorIds.filter(isUuid), roomIds: patch.area.roomIds.filter(isUuid) };
    if (patch.opening_statuses) {
      update.opening_statuses = Object.fromEntries(Object.entries(patch.opening_statuses).filter(([k, v]) => isUuid(k) && STATUS.has(v)));
    }
    if (patch.checklist) update.checklist = Object.fromEntries(Object.entries(patch.checklist).filter(([k]) => /^\d+$/.test(k)).map(([k, v]) => [k, !!v]));
    if (patch.notes !== undefined) update.notes = String(patch.notes).slice(0, 5000);
    if (patch.extra) {
      const x = patch.extra;
      update.extra = {
        materials: (x.materials ?? []).slice(0, 50).map((r) => ({ product: String(r.product ?? "").slice(0, 200), delivered: String(r.delivered ?? "").slice(0, 20), damaged: String(r.damaged ?? "").slice(0, 20) })),
        tm: x.tm ? { description: String(x.tm.description ?? "").slice(0, 2000), hours: String(x.tm.hours ?? "").slice(0, 40), materials: String(x.tm.materials ?? "").slice(0, 2000) } : undefined,
        photos: (x.photos ?? []).slice(0, 30).map((p) => ({ path: String(p.path), caption: String(p.caption ?? "").slice(0, 200) })),
      };
    }
    if (!Object.keys(update).length) return { ok: true };
    const { error } = await supabaseAdmin().from("sheets").update(update).eq("id", sheetId);
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Replace the sheet's issue list (the builder edits them as one list). */
export async function saveIssues(sheetId: string, issues: Issue[]): Promise<ActionResult> {
  try {
    await requireSession();
    await editableSheet(sheetId);
    const rows = issues.slice(0, 100).map((x) => ({
      id: isUuid(x.id) ? x.id : crypto.randomUUID(),
      sheet_id: sheetId,
      check_index: Number.isInteger(x.check_index) ? x.check_index : null,
      opening_id: isUuid(x.opening_id) ? x.opening_id : null,
      problem: PROBLEMS.has(x.problem) ? x.problem : "other",
      cause: CAUSES.has(x.cause) ? x.cause : "not_sure",
      next_step: NEXT.has(x.next_step) ? x.next_step : "repair_on_site",
      details: String(x.details ?? "").slice(0, 2000),
      photos: (x.photos ?? []).filter((p) => typeof p === "string").slice(0, 8),
    }));
    const db = supabaseAdmin();
    const keep = rows.map((r) => r.id);
    const del = keep.length
      ? await db.from("sheet_issues").delete().eq("sheet_id", sheetId).not("id", "in", `(${keep.join(",")})`)
      : await db.from("sheet_issues").delete().eq("sheet_id", sheetId);
    if (del.error) throw new Error(del.error.message);
    if (rows.length) {
      const up = await db.from("sheet_issues").upsert(rows, { onConflict: "id" });
      if (up.error) throw new Error(up.error.message);
    }
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function saveMarks(sheetId: string, strokes: Stroke[]): Promise<ActionResult> {
  try {
    await requireSession();
    await editableSheet(sheetId);
    const clean = cleanStrokes(strokes);
    const { error } = await supabaseAdmin().from("sheet_marks").upsert({ sheet_id: sheetId, strokes: clean, updated_at: new Date().toISOString() }, { onConflict: "sheet_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

function cleanStrokes(strokes: Stroke[]): Stroke[] {
  return (Array.isArray(strokes) ? strokes : [])
    .slice(0, 400)
    .map((s) => (Array.isArray(s) ? s : []).slice(0, 2000).filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)).map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] as [number, number]))
    .filter((s) => s.length > 0);
}

/** Upload a photo for the sheet's Photos section or an issue. Returns its object path and a URL. */
export async function uploadPhoto(sheetId: string, form: FormData): Promise<ActionResult<{ path: string; url: string }>> {
  try {
    await requireSession();
    const row = await editableSheet(sheetId);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) throw new Error("No photo chosen.");
    if (file.size > 12 * 1024 * 1024) throw new Error("That photo is over 12 MB.");
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) throw new Error("Photos must be JPEG, PNG, WebP or HEIC.");
    const ext = file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${row.job_id}/${sheetId}/${crypto.randomUUID()}.${ext}`;
    const db = supabaseAdmin();
    const up = await db.storage.from("signoff-photos").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
    if (up.error) throw new Error(up.error.message);
    const url = (await signedUrls("signoff-photos", [path])).get(path) ?? "";
    return { ok: true, path, url };
  } catch (e) {
    return fail(e);
  }
}

// ---------- Sign ----------

export async function signOnForemanPhone(
  sheetId: string,
  input: { name: string; termsAccepted: boolean; strokes: SignatureStrokes; notes: string },
): Promise<ActionResult<{ number: string }>> {
  try {
    const session = await requireSession();
    const info = await requestInfo();
    const r = await signAndLock({
      sheetId,
      method: "foreman_phone",
      signerName: input.name,
      contact: null,
      strokes: input.strokes,
      termsAccepted: input.termsAccepted,
      roomsAccepted: [],
      notes: input.notes,
      ip: info.ip,
      userAgent: info.userAgent,
      actor: session.name,
    });
    return { ok: true, number: r.number };
  } catch (e) {
    return fail(e);
  }
}

/** QR / text link for the GC's own phone. One-time; expires in 24 hours. */
export async function createGcPhoneLink(sheetId: string): Promise<ActionResult<{ url: string; qr: string }>> {
  try {
    const session = await requireSession();
    await editableSheet(sheetId);
    const t = newToken("sign");
    const db = supabaseAdmin();
    await db.from("sign_links").update({ revoked_at: new Date().toISOString() }).eq("sheet_id", sheetId).eq("channel", "qr").is("used_at", null).is("revoked_at", null);
    const { error } = await db.from("sign_links").insert({ id: t.id, sheet_id: sheetId, token_hash: t.hash, channel: "qr", expires_at: new Date(Date.now() + 24 * 3600_000).toISOString() });
    if (error) throw new Error(error.message);
    const url = `${await appUrl()}/s/${t.token}`;
    await audit(sheetId, "sign_link.created", { actor: session.name, detail: { channel: "qr" } });
    return { ok: true, url, qr: await QRCode.toDataURL(url, { margin: 1, width: 320, color: { dark: "#000000", light: "#ffffff" } }) };
  } catch (e) {
    return fail(e);
  }
}

/** Email for signature: GC not on site, refused on site, or asked to review first. */
export async function sendForSignature(
  sheetId: string,
  input: { name: string; email: string; reason: string },
): Promise<ActionResult<{ deadline: string; emailed: boolean; note: string | null }>> {
  try {
    const session = await requireSession();
    const row = await editableSheet(sheetId);
    if (row.status !== "draft") throw new Error("This sheet was already sent.");
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    if (!name) throw new Error("Enter the GC's name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
    if (!(UNSIGNED_REASONS as readonly string[]).includes(input.reason)) throw new Error("Pick why it wasn't signed on site.");
    const bundle = await loadSheet(sheetId);
    const def = bundle!.template.definition;
    const { unexplainedChecklistItems } = await import("@/lib/signoffs/rules");
    if (row.sections.includes("checklist") && unexplainedChecklistItems(def.checklist.length, row.checklist, bundle!.issues).length) {
      throw new Error("Some checklist items are not checked and not explained. Go back to Area first.");
    }

    const sentAt = new Date();
    const deadline = deemedAcceptanceDate(sentAt);
    const t = newToken("sign");
    const db = supabaseAdmin();
    const link = await db.from("sign_links").insert({ id: t.id, sheet_id: sheetId, token_hash: t.hash, channel: "email", expires_at: new Date(sentAt.getTime() + 45 * 86400_000).toISOString() });
    if (link.error) throw new Error(link.error.message);
    const upd = await db
      .from("sheets")
      .update({ status: "sent", method: "email", sent_to: { name, email }, sent_at: sentAt.toISOString(), deadline_at: deadline, reason_unsigned: input.reason })
      .eq("id", sheetId);
    if (upd.error) throw new Error(upd.error.message);

    const sent = await emailSigningLink(sheetId, row.number, { name, email }, t.token, deadline, false);
    await logEvent(sheetId, "sent", { actor: session.name, detail: { to: email, name, reason: input.reason, deadline, ...(sent.ok ? { id: sent.id } : { notSent: sent.reason }) } });
    await audit(sheetId, "sheet.sent_for_signature", { actor: session.name, detail: { to: email, reason: input.reason, deadline } });
    return { ok: true, deadline, emailed: sent.ok, note: sent.ok ? null : sent.reason };
  } catch (e) {
    return fail(e);
  }
}

/** Unsigned tab: "Send reminder now". */
export async function sendReminderNow(sheetId: string): Promise<ActionResult<{ note: string | null }>> {
  try {
    const session = await requireSession();
    const row = await getSheetRow(sheetId);
    if (!row || row.status !== "sent" || !row.sent_to?.email) throw new Error("This sheet isn't waiting for a signature.");
    const link = await activeEmailLink(sheetId);
    if (!link) throw new Error("The signing link expired or was used.");
    const sent = await emailSigningLink(sheetId, row.number, { name: row.sent_to.name ?? "", email: row.sent_to.email }, tokenFor("sign", link.id), row.deadline_at!, true);
    await logEvent(sheetId, "reminder", { actor: session.name, detail: { manual: true, to: row.sent_to.email, ...(sent.ok ? { id: sent.id } : { notSent: sent.reason }) } });
    return { ok: true, note: sent.ok ? null : sent.reason };
  } catch (e) {
    return fail(e);
  }
}

async function activeEmailLink(sheetId: string) {
  const { data } = await supabaseAdmin()
    .from("sign_links")
    .select("id, expires_at")
    .eq("sheet_id", sheetId)
    .eq("channel", "email")
    .is("used_at", null)
    .is("revoked_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data && new Date(data.expires_at).getTime() > Date.now() ? data : null;
}

/** Unsigned tab: "Copy signing link" (rebuilds the same link; nothing is stored in plain text). */
export async function signingLink(sheetId: string): Promise<ActionResult<{ url: string }>> {
  try {
    await requireSession();
    const link = await activeEmailLink(sheetId);
    if (!link) throw new Error("No active signing link for this sheet.");
    return { ok: true, url: `${await appUrl()}/s/${tokenFor("sign", link.id)}` };
  } catch (e) {
    return fail(e);
  }
}

// ---------- History ----------

/** "Start a corrected sheet": a new draft copied from a locked one, linked back to it. */
export async function startCorrection(sheetId: string) {
  const session = await requireSession();
  const row = await getSheetRow(sheetId);
  if (!row || !row.locked_at) throw new Error("Only locked sheets need a correction sheet.");
  const tpl = (await getCurrentTemplates()).find((t) => t.id === row.template_id) ?? (await getTemplate(row.template_id));
  const { data, error } = await supabaseAdmin()
    .from("sheets")
    .insert({
      job_id: row.job_id,
      template_id: tpl.id,
      terms_version: tpl.terms_version,
      sections: row.sections,
      area: row.area,
      opening_statuses: row.opening_statuses,
      checklist: row.checklist,
      extra: row.extra,
      notes: row.notes,
      supersedes_sheet_id: row.id,
      created_by_key: session.keyId,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await logEvent(data.id, "created", { actor: session.name, detail: { correctionOf: sheetNumber(row.number) } });
  redirect(`/sign-offs/${row.job_id}?sheet=${data.id}&step=area`);
}

/** Copy view-only link / share by email or text. The link expires in 30 days. */
export async function shareSheet(
  sheetId: string,
  input: { via: "email" | "text" | "link"; to: string; note: string },
): Promise<ActionResult<{ url: string; note: string | null }>> {
  try {
    const session = await requireSession();
    const row = await getSheetRow(sheetId);
    if (!row || !row.locked_at || !row.pdf_path) throw new Error("Only locked sheets can be shared.");
    const to = input.to.trim();
    if (input.via === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Error("Enter a valid email address.");
    if (input.via === "text" && !/^\+?[0-9 ()-]{10,}$/.test(to)) throw new Error("Enter a mobile number.");
    if (input.via === "text" && !textingEnabled()) throw new Error("Texting is off until Twilio A2P 10DLC registration is approved. Share by email for now.");
    const t = newToken("view");
    const expires = new Date(Date.now() + 30 * 86400_000);
    const url = `${await appUrl()}/v/${t.token}`;
    const db = supabaseAdmin();
    const ins = await db
      .from("sheet_shares")
      .insert({ id: t.id, sheet_id: sheetId, via: input.via === "link" ? "email" : input.via, to_address: input.via === "link" ? "(copied link)" : to, note: input.note.trim().slice(0, 500) || null, token_hash: t.hash, expires_at: expires.toISOString(), created_by_key: session.keyId })
      .select("id")
      .single();
    if (ins.error) throw new Error(ins.error.message);
    if (input.via === "link") {
      await db.from("sheet_shares").update({ sent_at: new Date().toISOString() }).eq("id", t.id);
      return { ok: true, url, note: null };
    }

    const bundle = await loadSheet(sheetId);
    const number = sheetNumber(row.number);
    const title = `${number} · ${bundle?.template.name ?? "Sign-off sheet"}`;
    let result;
    if (input.via === "email") {
      const pdf = await db.storage.from("signoff-pdfs").download(row.pdf_path);
      if (pdf.error) throw new Error(pdf.error.message);
      result = await sendEmail({
        to: [to],
        subject: `${title} (shared by Division Eight)`,
        text: `${session.name} shared ${title} with you.${input.note.trim() ? `\n\n${input.note.trim()}` : ""}\n\nView it: ${url} (link expires in 30 days). The PDF is attached.`,
        html: emailHtml({
          heading: `${session.name} shared ${number}`,
          paragraphs: [`${bundle?.template.name ?? "Sign-off sheet"}, locked record.`, ...(input.note.trim() ? [input.note.trim()] : []), "The PDF is attached. The view-only link expires in 30 days."],
          button: { label: "View the sheet", url },
          pixelUrl: `${await appUrl()}/api/signoffs/open/${tokenFor("open", t.id)}?k=share`,
        }),
        attachments: [{ filename: `${number}.pdf`, content: Buffer.from(await pdf.data.arrayBuffer()) }],
      });
    } else {
      result = await sendText(to, `Division Eight: ${session.name} shared ${title}.${input.note.trim() ? ` ${input.note.trim()}` : ""} View (expires in 30 days): ${url}`);
    }
    await db.from("sheet_shares").update(result.ok ? { sent_at: new Date().toISOString() } : { send_error: result.reason }).eq("id", t.id);
    await audit(sheetId, "sheet.shared", { actor: session.name, detail: { via: input.via, to, sent: result.ok, ...(result.ok ? {} : { reason: result.reason }) } });
    return { ok: true, url, note: result.ok ? null : result.reason };
  } catch (e) {
    return fail(e);
  }
}

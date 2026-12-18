"use server";

import { getCurrentTemplates, getJobSetup, loadSheet, logEvent, audit } from "@/lib/signoffs/data";
import { signAndLock, SignError } from "@/lib/signoffs/finalize";
import { resolveSignLink } from "@/lib/signoffs/links";
import { emailHtml, officeEmails, sendEmail } from "@/lib/signoffs/messaging";
import { sheetNumber, type Stroke } from "@/lib/signoffs/model";
import { SheetLockedError } from "@/lib/signoffs/rules";
import { appUrl, requestInfo } from "@/lib/signoffs/tokens";
import { paperOpenings, type SignatureStrokes } from "@/lib/signoffs/view";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Public actions for the GC's signing page. No session: the signing token is
// the access, and every action re-checks it.

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (e: unknown) => ({ ok: false as const, error: e instanceof SignError || e instanceof SheetLockedError ? e.message : `Something went wrong: ${(e as Error).message}` });

async function link(token: string) {
  const r = await resolveSignLink(String(token));
  if (!r.ok) throw new SignError(r.reason === "used" ? "This sheet was already signed." : "This signing link expired. Ask Division Eight for a new one.");
  return r;
}

const cleanStrokes = (strokes: unknown): Stroke[] =>
  (Array.isArray(strokes) ? strokes : [])
    .slice(0, 200)
    .map((s) => (Array.isArray(s) ? s : []).slice(0, 2000).filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)).map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] as [number, number]))
    .filter((s) => s.length > 0);

export async function gcSign(
  token: string,
  input: { name: string; contact: string; notes: string; termsAccepted: boolean; strokes: SignatureStrokes; roomsAccepted: string[]; marks: Stroke[] },
): Promise<Result<{ number: string }>> {
  try {
    const { link: l, sheet } = await link(token);
    const setup = await getJobSetup(sheet.job_id);
    const rooms = [...new Set(paperOpenings(setup!, { area: sheet.area, openingStatuses: sheet.opening_statuses }).map((o) => o.roomId))];
    const accepted = input.roomsAccepted.filter((id) => rooms.includes(id));
    if (accepted.length < rooms.length) throw new SignError(`Accept every room first (${accepted.length} of ${rooms.length} accepted).`);
    const marks = cleanStrokes(input.marks);
    if (marks.length) {
      // The GC's own marks are added to the foreman's before the sheet is printed.
      const existing = (await loadSheet(sheet.id))!.marks;
      const up = await supabaseAdmin().from("sheet_marks").upsert({ sheet_id: sheet.id, strokes: [...existing, ...marks] });
      if (up.error) throw new SignError(up.error.message);
    }
    const info = await requestInfo();
    const r = await signAndLock({
      sheetId: sheet.id,
      method: l.channel === "qr" ? "gc_phone" : "email",
      signerName: String(input.name ?? ""),
      contact: String(input.contact ?? "").trim() || null,
      strokes: input.strokes,
      termsAccepted: input.termsAccepted === true,
      roomsAccepted: accepted,
      notes: String(input.notes ?? "").slice(0, 5000),
      ip: info.ip,
      userAgent: info.userAgent,
      actor: `GC: ${String(input.name ?? "").trim()}`,
    });
    return { ok: true, number: r.number };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Dispute in writing: the listed openings go to a new punch close-out sheet
 * (linked back to this one) and are marked Punch here. The rest of the sheet
 * can still be signed, or is deemed accepted at the deadline.
 */
export async function gcDispute(token: string, input: { name: string; text: string; openingIds: string[] }): Promise<Result<{ punchSheet: string }>> {
  try {
    const { sheet } = await link(token);
    const name = String(input.name ?? "").trim().slice(0, 120);
    const text = String(input.text ?? "").trim().slice(0, 4000);
    if (!name) throw new SignError("Enter your name.");
    if (text.length < 10) throw new SignError("Describe what's wrong, listing the specific items.");
    const setup = (await getJobSetup(sheet.job_id))!;
    const openings = paperOpenings(setup, { area: sheet.area, openingStatuses: sheet.opening_statuses });
    const picked = openings.filter((o) => input.openingIds.includes(o.id));
    if (!picked.length) throw new SignError("Pick at least one opening you dispute.");

    const db = supabaseAdmin();
    const tpl = (await getCurrentTemplates()).find((t) => t.key === "punch_closeout") ?? (await getCurrentTemplates())[0];
    const info = await requestInfo();
    const today = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", dateStyle: "medium" }).format(new Date());
    const ins = await db
      .from("sheets")
      .insert({
        job_id: sheet.job_id,
        template_id: tpl.id,
        terms_version: tpl.terms_version,
        sections: tpl.definition.sections,
        area: { floorIds: [], roomIds: [...new Set(picked.map((o) => o.roomId))] },
        opening_statuses: Object.fromEntries(picked.map((o) => [o.id, "punch"])),
        notes: `Disputed by ${name} on ${today} (from ${sheetNumber(sheet.number)}): ${text}`,
        source_sheet_id: sheet.id,
      })
      .select("id, number")
      .single();
    if (ins.error) throw new Error(ins.error.message);
    const punchNo = sheetNumber(ins.data.number);

    const statuses = { ...sheet.opening_statuses, ...Object.fromEntries(picked.map((o) => [o.id, "punch"])) };
    const note = `${sheet.notes ? sheet.notes + "\n" : ""}Disputed by ${name} on ${today}: ${picked.map((o) => o.mark).join(", ")} moved to ${punchNo}.`;
    const upd = await db.from("sheets").update({ opening_statuses: statuses, notes: note.slice(0, 5000) }).eq("id", sheet.id);
    if (upd.error) throw new Error(upd.error.message);

    await logEvent(sheet.id, "disputed", { actor: name, ip: info.ip, userAgent: info.userAgent, detail: { text, openings: picked.map((o) => o.mark), punchSheet: punchNo } });
    await logEvent(ins.data.id, "created", { actor: name, detail: { disputeOf: sheetNumber(sheet.number) } });
    await audit(sheet.id, "sheet.disputed", { actor: `GC: ${name}`, ip: info.ip, userAgent: info.userAgent, detail: { text, openings: picked.map((o) => o.mark), punchSheet: punchNo } });
    const to = officeEmails();
    if (to.length) {
      await sendEmail({
        to,
        subject: `${sheetNumber(sheet.number)} disputed by ${name}`,
        text: `${name} disputed ${picked.map((o) => o.mark).join(", ")} on ${sheetNumber(sheet.number)} (${setup.job.name}): ${text}\nPunch sheet ${punchNo} was started.`,
        html: emailHtml({
          heading: `${sheetNumber(sheet.number)} disputed`,
          paragraphs: [`${name} disputed ${picked.map((o) => o.mark).join(", ")} on ${setup.job.name}.`, `“${text}”`, `Punch close-out sheet ${punchNo} was started with those openings.`],
          button: { label: "Open the punch sheet", url: `${await appUrl()}/sign-offs/${sheet.job_id}?sheet=${ins.data.id}&step=area` },
        }),
      });
    }
    return { ok: true, punchSheet: punchNo };
  } catch (e) {
    return fail(e);
  }
}

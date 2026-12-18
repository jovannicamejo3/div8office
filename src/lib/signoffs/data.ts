import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Issue, SectionKey, SheetStatus, SignMethod, Template, Terms } from "./model";
import type { JobSetup, SheetDraft, SheetExtra, SignatureView } from "./view";

// NOTE: callers check access first (requireSession() for staff pages, or a
// verified token for GC pages). These functions use the secret key.

type Db = ReturnType<typeof supabaseAdmin>;
const db = () => supabaseAdmin();

function must<T>(r: { data: T | null; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data as T;
}

/** Signed URLs for private objects (plan sheets, photos, PDFs). */
export async function signedUrls(bucket: string, paths: string[], seconds = 3600): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const unique = [...new Set(paths.filter(Boolean))];
  await Promise.all(
    unique.map(async (p) => {
      const { data } = await db().storage.from(bucket).createSignedUrl(p, seconds);
      if (data?.signedUrl) out.set(p, data.signedUrl);
    }),
  );
  return out;
}

export async function listSignoffJobs(): Promise<{ id: string; name: string; address: string | null; openings: number }[]> {
  const jobs = must(await db().from("jobs").select("id, name, address").order("created_at", { ascending: false }), "jobs") as {
    id: string;
    name: string;
    address: string | null;
  }[];
  const openings = must(await db().from("openings").select("job_id"), "openings") as { job_id: string }[];
  const count = new Map<string, number>();
  for (const o of openings) count.set(o.job_id, (count.get(o.job_id) ?? 0) + 1);
  return jobs.filter((j) => count.has(j.id)).map((j) => ({ ...j, openings: count.get(j.id) ?? 0 }));
}

export async function getJobSetup(jobId: string): Promise<JobSetup | null> {
  const d = db();
  const job = must(await d.from("jobs").select("id, name, address, proposal, gc_company_id").eq("id", jobId).maybeSingle(), "job") as {
    id: string;
    name: string;
    address: string | null;
    proposal: string | null;
    gc_company_id: string | null;
  } | null;
  if (!job) return null;
  const [gc, buildings, floors, rooms, openings, plans, links] = await Promise.all([
    job.gc_company_id ? d.from("companies").select("name").eq("id", job.gc_company_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    d.from("buildings").select("id, name, sort").eq("job_id", jobId),
    d.from("floors").select("id, name, sort, building_id").eq("job_id", jobId),
    d.from("rooms").select("id, floor_id, name, sort").eq("job_id", jobId),
    d.from("openings").select("id, room_id, mark, type, size, model, noa, sort").eq("job_id", jobId),
    d.from("plan_sheets").select("id, label, image_path, width, height, sort").eq("job_id", jobId).order("sort"),
    d.from("plan_sheet_rooms").select("plan_sheet_id, room_id"),
  ]);
  const bName = new Map((must(buildings, "buildings") as { id: string; name: string; sort: number }[]).map((b) => [b.id, b]));
  const planRows = must(plans, "plans") as { id: string; label: string; image_path: string; width: number | null; height: number | null }[];
  const urls = await signedUrls("plan-sheets", planRows.map((p) => p.image_path));
  const planIds = new Set(planRows.map((p) => p.id));
  const roomLinks = (must(links, "plan rooms") as { plan_sheet_id: string; room_id: string }[]).filter((l) => planIds.has(l.plan_sheet_id));

  return {
    job: { id: job.id, name: job.name, address: job.address, proposal: job.proposal, gc: (gc.data as { name: string } | null)?.name ?? null },
    floors: (must(floors, "floors") as { id: string; name: string; sort: number; building_id: string }[])
      .map((f) => ({ id: f.id, name: f.name, building: bName.get(f.building_id)?.name ?? "", sort: (bName.get(f.building_id)?.sort ?? 0) * 1000 + f.sort }))
      .sort((a, b) => a.sort - b.sort),
    rooms: must(rooms, "rooms") as JobSetup["rooms"],
    openings: must(openings, "openings") as JobSetup["openings"],
    plans: planRows.map((p) => ({
      id: p.id,
      label: p.label,
      url: urls.get(p.image_path) ?? "",
      width: p.width,
      height: p.height,
      roomIds: roomLinks.filter((l) => l.plan_sheet_id === p.id).map((l) => l.room_id),
    })),
  };
}

export async function getCurrentTemplates(): Promise<Template[]> {
  return must(
    await db().from("signoff_templates").select("id, key, version, name, terms_version, definition").eq("is_current", true).order("created_at"),
    "templates",
  ) as Template[];
}

export async function getTemplate(id: string): Promise<Template> {
  return must(await db().from("signoff_templates").select("id, key, version, name, terms_version, definition").eq("id", id).single(), "template") as Template;
}

export async function getTerms(version: number): Promise<Terms> {
  return must(await db().from("signoff_terms").select("version, title, clauses, is_draft").eq("version", version).single(), "terms") as Terms;
}

export type SheetRow = {
  id: string;
  number: number;
  job_id: string;
  template_id: string;
  terms_version: number;
  status: SheetStatus;
  sections: SectionKey[];
  area: { floorIds: string[]; roomIds: string[] };
  opening_statuses: Record<string, "installed" | "punch" | "not_ready">;
  checklist: Record<string, boolean>;
  extra: SheetExtra;
  notes: string;
  method: SignMethod | null;
  reason_unsigned: string | null;
  sent_to: { name?: string; email?: string; phone?: string } | null;
  sent_at: string | null;
  deadline_at: string | null;
  locked_at: string | null;
  pdf_path: string | null;
  pdf_sha256: string | null;
  supersedes_sheet_id: string | null;
  source_sheet_id: string | null;
  created_by_key: string | null;
  created_at: string;
  updated_at: string;
};

export const SHEET_COLUMNS =
  "id, number, job_id, template_id, terms_version, status, sections, area, opening_statuses, checklist, extra, notes, method, reason_unsigned, sent_to, sent_at, deadline_at, locked_at, pdf_path, pdf_sha256, supersedes_sheet_id, source_sheet_id, created_by_key, created_at, updated_at";

export type SignatureRow = {
  id: string;
  signer_name: string;
  signer_role: string;
  contact: string | null;
  method: SignMethod;
  strokes: SignatureView["strokes"];
  rooms_accepted: string[];
  ip: string | null;
  user_agent: string | null;
  signed_at: string;
};

export type SheetBundle = {
  sheet: SheetRow;
  template: Template;
  terms: Terms;
  issues: (Issue & { photoUrls: string[] })[];
  marks: SheetDraft["marks"];
  signatures: SignatureRow[];
  preparedBy: string | null;
};

export async function getSheetRow(id: string, d: Db = db()): Promise<SheetRow | null> {
  return must(await d.from("sheets").select(SHEET_COLUMNS).eq("id", id).maybeSingle(), "sheet") as SheetRow | null;
}

export async function loadSheet(id: string): Promise<SheetBundle | null> {
  const d = db();
  const sheet = await getSheetRow(id, d);
  if (!sheet) return null;
  const [template, terms, issues, marks, signatures, preparer] = await Promise.all([
    getTemplate(sheet.template_id),
    getTerms(sheet.terms_version),
    d.from("sheet_issues").select("id, check_index, opening_id, problem, cause, next_step, details, photos").eq("sheet_id", id).order("created_at"),
    d.from("sheet_marks").select("strokes").eq("sheet_id", id).maybeSingle(),
    d.from("signatures").select("id, signer_name, signer_role, contact, method, strokes, rooms_accepted, ip, user_agent, signed_at").eq("sheet_id", id).order("signed_at"),
    sheet.created_by_key ? d.from("access_keys").select("name").eq("id", sheet.created_by_key).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  const issueRows = must(issues, "issues") as Issue[];
  const photoPaths = [...issueRows.flatMap((x) => x.photos), ...(sheet.extra.photos ?? []).map((p) => p.path)];
  const urls = await signedUrls("signoff-photos", photoPaths);
  sheet.extra = { ...sheet.extra, photos: (sheet.extra.photos ?? []).map((p) => ({ ...p, url: urls.get(p.path) })) };
  return {
    sheet,
    template,
    terms,
    issues: issueRows.map((x) => ({ ...x, photoUrls: x.photos.map((p) => urls.get(p) ?? "").filter(Boolean) })),
    marks: ((must(marks, "marks") as { strokes: SheetDraft["marks"] } | null)?.strokes ?? []) as SheetDraft["marks"],
    signatures: must(signatures, "signatures") as SignatureRow[],
    preparedBy: (preparer.data as { name: string } | null)?.name ?? null,
  };
}

export function toDraft(b: SheetBundle): SheetDraft {
  return {
    number: b.sheet.number,
    status: b.sheet.status,
    createdAt: b.sheet.created_at,
    lockedAt: b.sheet.locked_at,
    sections: b.sheet.sections,
    area: b.sheet.area,
    openingStatuses: b.sheet.opening_statuses,
    checklist: b.sheet.checklist,
    notes: b.sheet.notes,
    extra: b.sheet.extra,
    issues: b.issues,
    marks: b.marks,
    preparedBy: b.preparedBy,
  };
}

export const toSignatureViews = (rows: SignatureRow[]): SignatureView[] =>
  rows.map((s) => ({ name: s.signer_name, role: s.signer_role, contact: s.contact, method: s.method, signedAt: s.signed_at, strokes: s.strokes }));

export type SheetListItem = Pick<
  SheetRow,
  "id" | "number" | "status" | "area" | "opening_statuses" | "method" | "reason_unsigned" | "sent_to" | "sent_at" | "deadline_at" | "locked_at" | "pdf_path" | "created_at" | "updated_at" | "template_id" | "source_sheet_id" | "supersedes_sheet_id"
> & { templateName: string; signer: string | null; events: { kind: string; created_at: string; detail: Record<string, unknown> }[] };

export async function listSheets(jobId: string, statuses: SheetStatus[]): Promise<SheetListItem[]> {
  const d = db();
  const rows = must(
    await d
      .from("sheets")
      .select("id, number, status, area, opening_statuses, method, reason_unsigned, sent_to, sent_at, deadline_at, locked_at, pdf_path, created_at, updated_at, template_id, source_sheet_id, supersedes_sheet_id")
      .eq("job_id", jobId)
      .in("status", statuses)
      .order("number", { ascending: false }),
    "sheets",
  ) as Omit<SheetListItem, "templateName" | "signer" | "events">[];
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [templates, sigs, events] = await Promise.all([
    d.from("signoff_templates").select("id, name"),
    d.from("signatures").select("sheet_id, signer_name").in("sheet_id", ids),
    d.from("sheet_events").select("sheet_id, kind, created_at, detail").in("sheet_id", ids).order("created_at"),
  ]);
  const tName = new Map((must(templates, "templates") as { id: string; name: string }[]).map((t) => [t.id, t.name]));
  const signer = new Map((must(sigs, "signatures") as { sheet_id: string; signer_name: string }[]).map((s) => [s.sheet_id, s.signer_name]));
  const ev = must(events, "events") as { sheet_id: string; kind: string; created_at: string; detail: Record<string, unknown> }[];
  return rows.map((r) => ({
    ...r,
    templateName: tName.get(r.template_id) ?? "Sheet",
    signer: signer.get(r.id) ?? null,
    events: ev.filter((e) => e.sheet_id === r.id),
  }));
}

export async function logEvent(
  sheetId: string,
  kind: string,
  opts: { detail?: Record<string, unknown>; actor?: string | null; ip?: string | null; userAgent?: string | null; dedupeKey?: string } = {},
): Promise<boolean> {
  const { error } = await db()
    .from("sheet_events")
    .insert({ sheet_id: sheetId, kind, detail: opts.detail ?? {}, actor: opts.actor ?? null, ip: opts.ip ?? null, user_agent: opts.userAgent ?? null, dedupe_key: opts.dedupeKey ?? null });
  if (error && /duplicate key|unique/i.test(error.message)) return false; // already logged (idempotent runs)
  if (error) throw new Error(`event: ${error.message}`);
  return true;
}

export async function audit(sheetId: string | null, action: string, opts: { actor?: string | null; detail?: Record<string, unknown>; ip?: string | null; userAgent?: string | null } = {}) {
  await db().from("audit_log").insert({ sheet_id: sheetId, action, actor: opts.actor ?? null, detail: opts.detail ?? {}, ip: opts.ip ?? null, user_agent: opts.userAgent ?? null });
}

export type ShareRow = { id: string; sheet_id: string; via: "email" | "text"; to_address: string; note: string | null; created_at: string; sent_at: string | null; send_error: string | null; opened_at: string | null; expires_at: string };

export async function listShares(sheetIds: string[]): Promise<ShareRow[]> {
  if (!sheetIds.length) return [];
  return must(
    await db().from("sheet_shares").select("id, sheet_id, via, to_address, note, created_at, sent_at, send_error, opened_at, expires_at").in("sheet_id", sheetIds).order("created_at", { ascending: false }),
    "shares",
  ) as ShareRow[];
}

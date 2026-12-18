// Turns a sheet's raw data into exactly what the paper shows. Pure, so the
// builder preview (client), the GC page and the PDF render the same thing.
import { formatLong } from "@/lib/dates";
import {
  CAUSE_LABEL,
  NEXT_STEP_LABEL,
  PROBLEM_LABEL,
  SIGN_METHOD_LABEL,
  sheetNumber,
  type Issue,
  type OpeningStatus,
  type SectionKey,
  type SignMethod,
  type Stroke,
  type Template,
  type Terms,
} from "./model";
import { areaCompletion, areaCompletionText, unexplainedChecklistItems } from "./rules";

export type JobSetup = {
  job: { id: string; name: string; address: string | null; proposal: string | null; gc: string | null };
  floors: { id: string; name: string; building: string; sort: number }[];
  rooms: { id: string; floor_id: string; name: string; sort: number }[];
  openings: { id: string; room_id: string; mark: string; type: string | null; size: string | null; model: string | null; noa: string | null; sort: number }[];
  plans: { id: string; label: string; url: string; width: number | null; height: number | null; roomIds: string[] }[];
};

export type MaterialRow = { product: string; delivered: string; damaged: string };
export type TmTicket = { description: string; hours: string; materials: string };
export type SheetExtra = { materials?: MaterialRow[]; tm?: TmTicket; photos?: { path: string; url?: string; caption?: string }[] };

export type SignatureStrokes = { w: number; h: number; strokes: Stroke[] };
export type SignatureView = {
  name: string;
  role: string;
  contact: string | null;
  method: SignMethod;
  signedAt: string; // ISO
  strokes: SignatureStrokes;
};

export type SheetDraft = {
  number: number;
  status: "draft" | "sent" | "signed" | "deemed_accepted" | "void";
  createdAt: string; // ISO
  lockedAt: string | null;
  sections: SectionKey[];
  area: { floorIds: string[]; roomIds: string[] };
  openingStatuses: Record<string, OpeningStatus>;
  checklist: Record<string, boolean>;
  notes: string;
  extra: SheetExtra;
  issues: (Issue & { photoUrls?: string[] })[];
  marks: Stroke[];
  preparedBy: string | null;
};

export type PaperOpening = {
  id: string;
  mark: string;
  room: string;
  roomId: string;
  floor: string;
  type: string;
  size: string;
  status: OpeningStatus;
};

export type PaperModel = {
  number: string;
  templateName: string;
  templateVersion: number;
  job: JobSetup["job"];
  date: string;
  areaLabel: string;
  sections: SectionKey[];
  openings: PaperOpening[];
  punch: { mark: string; room: string }[];
  checklist: { text: string; checked: boolean; explanation: string | null }[];
  unexplained: number[];
  plans: JobSetup["plans"];
  issues: { num: number; opening: string; problem: string; cause: string; nextStep: string; details: string; photoUrls: string[]; fromChecklist: string | null }[];
  extra: SheetExtra;
  notes: string;
  completion: { complete: boolean; text: string } | null;
  acknowledgment: string;
  terms: Terms;
  preparedBy: string | null;
  signatures: SignatureView[];
  marks: Stroke[];
  audit: string[] | null;
  locked: boolean;
};

/** Selected rooms: every room of a picked floor plus single picked rooms, in job order. */
export function selectedRooms(setup: JobSetup, area: SheetDraft["area"]) {
  const floors = new Set(area.floorIds);
  const rooms = new Set(area.roomIds);
  return setup.rooms
    .filter((r) => floors.has(r.floor_id) || rooms.has(r.id))
    .sort((a, b) => floorSort(setup, a.floor_id) - floorSort(setup, b.floor_id) || a.sort - b.sort);
}
const floorSort = (s: JobSetup, id: string) => s.floors.find((f) => f.id === id)?.sort ?? 0;

/** "Floor 2: Master bed, Master bed - terrace" / "Floor 1 (all rooms)" */
export function areaLabel(setup: JobSetup, area: SheetDraft["area"]): string {
  const rooms = selectedRooms(setup, area);
  if (rooms.length === 0) return "No area picked yet";
  const parts: string[] = [];
  for (const f of [...setup.floors].sort((a, b) => a.sort - b.sort)) {
    const inFloor = rooms.filter((r) => r.floor_id === f.id);
    if (!inFloor.length) continue;
    const all = setup.rooms.filter((r) => r.floor_id === f.id).length;
    parts.push(inFloor.length === all ? `${f.name} (all rooms)` : `${f.name}: ${inFloor.map((r) => r.name).join(", ")}`);
  }
  return parts.join(" · ");
}

export function paperOpenings(setup: JobSetup, draft: Pick<SheetDraft, "area" | "openingStatuses">): PaperOpening[] {
  const rooms = selectedRooms(setup, draft.area);
  const floorName = new Map(setup.floors.map((f) => [f.id, f.name]));
  return rooms.flatMap((r) =>
    setup.openings
      .filter((o) => o.room_id === r.id)
      .sort((a, b) => a.sort - b.sort)
      .map((o) => ({
        id: o.id,
        mark: o.mark,
        room: r.name,
        roomId: r.id,
        floor: floorName.get(r.floor_id) ?? "",
        type: o.type ?? "",
        size: o.size ?? "",
        status: draft.openingStatuses[o.id] ?? "installed",
      })),
  );
}

export function buildPaper(opts: {
  setup: JobSetup;
  template: Pick<Template, "name" | "version" | "definition">;
  terms: Terms;
  draft: SheetDraft;
  signatures?: SignatureView[];
  audit?: string[] | null;
}): PaperModel {
  const { setup, template, terms, draft } = opts;
  const def = template.definition;
  const openings = paperOpenings(setup, draft);
  const openingLabel = new Map(setup.openings.map((o) => [o.id, o.mark]));
  const roomIds = new Set(openings.map((o) => o.roomId));
  const unexplained = unexplainedChecklistItems(def.checklist.length, draft.checklist, draft.issues);
  const statuses = openings.map((o) => o.status);
  const completion = def.showsCompletionBox ? areaCompletion(statuses, draft.issues.length) : null;
  const firstNote = (i: number) => draft.issues.find((x) => x.check_index === i && x.details.trim())?.details.trim() ?? null;

  return {
    number: sheetNumber(draft.number),
    templateName: template.name,
    templateVersion: template.version,
    job: setup.job,
    date: formatLong((draft.lockedAt ?? draft.createdAt).slice(0, 10)),
    areaLabel: areaLabel(setup, draft.area),
    sections: draft.sections,
    openings,
    punch: openings.filter((o) => o.status === "punch").map((o) => ({ mark: o.mark, room: o.room })),
    checklist: def.checklist.map((text, i) => ({ text, checked: !!draft.checklist[String(i)], explanation: firstNote(i) })),
    unexplained,
    plans: setup.plans.filter((p) => p.roomIds.some((id) => roomIds.has(id))),
    issues: draft.issues.map((x, i) => ({
      num: i + 1,
      opening: x.opening_id ? (openingLabel.get(x.opening_id) ?? "Opening") : "Whole area",
      problem: PROBLEM_LABEL[x.problem],
      cause: CAUSE_LABEL[x.cause],
      nextStep: NEXT_STEP_LABEL[x.next_step],
      details: x.details,
      photoUrls: x.photoUrls ?? [],
      fromChecklist: x.check_index !== null ? (def.checklist[x.check_index] ?? null) : null,
    })),
    extra: draft.extra,
    notes: draft.notes,
    completion: completion ? { complete: completion.complete, text: areaCompletionText(completion) } : null,
    acknowledgment: def.acknowledgment,
    terms,
    preparedBy: draft.preparedBy,
    signatures: opts.signatures ?? [],
    marks: draft.marks,
    audit: opts.audit ?? null,
    locked: draft.lockedAt !== null,
  };
}

/** Audit trail lines printed on the sheet after signing (the PDF's SHA-256 is recorded with the sheet). */
export function auditLines(a: {
  signer: string;
  contact: string | null;
  signedAt: string;
  method: SignMethod;
  ip: string | null;
  userAgent: string | null;
  roomsAccepted: string[];
  markCount: number;
  termsVersion: number;
  templateName: string;
  templateVersion: number;
}): string[] {
  const when = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "long" }).format(new Date(a.signedAt));
  return [
    `Signed by ${a.signer}${a.contact ? ` (${a.contact})` : ""} on ${when}.`,
    `Method: ${SIGN_METHOD_LABEL[a.method]}.${a.roomsAccepted.length ? ` Rooms accepted: ${a.roomsAccepted.join(", ")}.` : ""}`,
    `Device: ${a.userAgent ?? "unknown"}. IP address: ${a.ip ?? "unknown"}.`,
    `Marks drawn on the sheet: ${a.markCount}. Template: ${a.templateName} v${a.templateVersion}; terms v${a.termsVersion}.`,
    "The signer agreed to the acceptance and limitation of liability terms above. Electronic signature under Florida's Uniform Electronic Transaction Act (s. 668.50). The PDF's SHA-256 fingerprint is recorded with this sheet so any later change can be detected.",
  ];
}

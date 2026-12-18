// Sign-off sheets: shared types and labels. Pure: safe on server and client.

export type SectionKey = "openings" | "plan" | "checklist" | "punch" | "photos" | "materials" | "tm";

/** Section library the foreman can add, remove and reorder. */
export const SECTION_LIBRARY: { key: SectionKey; label: string; note: string }[] = [
  { key: "openings", label: "Opening list", note: "From the job setup" },
  { key: "plan", label: "Floor plan markup", note: "Architect plan for the rooms" },
  { key: "checklist", label: "Install checklist", note: "Yes or no items" },
  { key: "punch", label: "Punch items", note: "From openings marked Punch" },
  { key: "photos", label: "Photos", note: "Before and after" },
  { key: "materials", label: "Materials received", note: "Counts and damage" },
  { key: "tm", label: "Extra work", note: "T&M hours and materials" },
];

export const sectionLabel = (k: SectionKey) => SECTION_LIBRARY.find((s) => s.key === k)?.label ?? k;

export type TemplateDefinition = {
  sections: SectionKey[];
  acknowledgment: string;
  showsCompletionBox: boolean;
  checklist: string[];
};

export type Template = {
  id: string;
  key: string;
  version: number;
  name: string;
  terms_version: number;
  definition: TemplateDefinition;
};

export type Terms = { version: number; title: string; clauses: string[]; is_draft: boolean };

export type OpeningStatus = "installed" | "punch" | "not_ready";
export const OPENING_STATUS_LABEL: Record<OpeningStatus, string> = {
  installed: "Installed",
  punch: "Punch",
  not_ready: "Not ready",
};
/** Tap to cycle: Installed → Punch → Not ready → Installed. */
export const nextStatus = (s: OpeningStatus): OpeningStatus =>
  s === "installed" ? "punch" : s === "punch" ? "not_ready" : "installed";

export type IssueProblem = "damaged" | "missing_piece" | "wont_operate" | "other";
export type IssueCause = "our_install" | "other_trade" | "manufacturer" | "not_sure";
export type IssueNextStep = "repair_on_site" | "order_part" | "replace_unit" | "gc_or_other_trade";

export const PROBLEM_LABEL: Record<IssueProblem, string> = {
  damaged: "Damaged",
  missing_piece: "Missing piece",
  wont_operate: "Won't operate or lock",
  other: "Other",
};
export const CAUSE_LABEL: Record<IssueCause, string> = {
  our_install: "Our install",
  other_trade: "Other trade",
  manufacturer: "Manufacturer",
  not_sure: "Not sure yet",
};
export const NEXT_STEP_LABEL: Record<IssueNextStep, string> = {
  repair_on_site: "Repair on site",
  order_part: "Order part",
  replace_unit: "Replace unit",
  gc_or_other_trade: "GC or other trade to fix",
};

export type Issue = {
  id: string;
  check_index: number | null;
  opening_id: string | null; // null = "Whole area"
  problem: IssueProblem;
  cause: IssueCause;
  next_step: IssueNextStep;
  details: string;
  photos: string[];
};

export type SheetStatus = "draft" | "sent" | "signed" | "deemed_accepted" | "void";
export type SignMethod = "foreman_phone" | "gc_phone" | "email";
export const SIGN_METHOD_LABEL: Record<SignMethod, string> = {
  foreman_phone: "On the foreman's phone",
  gc_phone: "On the GC's own phone",
  email: "By emailed link",
};

/** A point is [x, y] in sheet coordinates; a stroke is a list of points. */
export type Point = [number, number];
export type Stroke = Point[];

export const sheetNumber = (n: number) => `SO-${String(n).padStart(4, "0")}`;

export const UNSIGNED_REASONS = [
  "GC not on site",
  "GC refused to sign on site",
  "GC asked to review first",
] as const;

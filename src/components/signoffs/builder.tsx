"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import {
  createGcPhoneLink,
  saveDraft,
  saveIssues,
  saveMarks,
  sendForSignature,
  setTemplate,
  signOnForemanPhone,
  uploadPhoto,
} from "@/app/(portal)/sign-offs/actions";
import { Button } from "@/components/button";
import {
  CAUSE_LABEL,
  NEXT_STEP_LABEL,
  OPENING_STATUS_LABEL,
  PROBLEM_LABEL,
  SECTION_LIBRARY,
  UNSIGNED_REASONS,
  nextStatus,
  sectionLabel,
  type Issue,
  type IssueCause,
  type IssueNextStep,
  type IssueProblem,
  type OpeningStatus,
  type SectionKey,
  type SignMethod,
  type Stroke,
  type Template,
  type Terms,
} from "@/lib/signoffs/model";
import { signBlockers, toggleChecklistItem, unexplainedChecklistItems } from "@/lib/signoffs/rules";
import { buildPaper, paperOpenings, type JobSetup, type SheetDraft, type SheetExtra, type SignatureStrokes } from "@/lib/signoffs/view";
import { PenLayer } from "./pen-layer";
import { PAPER_WIDTH, SheetPaper } from "./sheet-paper";
import { Blockers, NameField, NotesField, TermsBox } from "./sign-fields";
import { SignatureField } from "./signature-field";

export type Step = "template" | "area" | "sign";

type Props = {
  jobId: string;
  sheetId: string;
  setup: JobSetup;
  templates: Template[];
  terms: Record<number, Terms>;
  templateId: string;
  draft: SheetDraft;
  step: Step;
  sent: { name: string; email: string; deadline: string } | null;
};

const uid = () => crypto.randomUUID();

export function Builder(p: Props) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(p.step);
  const [templateId, setTemplateId] = useState(p.templateId);
  const [sections, setSections] = useState<SectionKey[]>(p.draft.sections);
  const [area, setArea] = useState(p.draft.area);
  const [statuses, setStatuses] = useState<Record<string, OpeningStatus>>(p.draft.openingStatuses);
  const [checklist, setChecklist] = useState(p.draft.checklist);
  const [issues, setIssues] = useState<(Issue & { photoUrls?: string[] })[]>(p.draft.issues);
  const [notes, setNotes] = useState(p.draft.notes);
  const [extra, setExtra] = useState<SheetExtra>(p.draft.extra);
  const [marks, setMarks] = useState<Stroke[]>(p.draft.marks);
  const [pen, setPen] = useState(false);
  const [save, setSave] = useState<{ state: "idle" | "saving" | "saved" | "error"; msg?: string }>({ state: "idle" });
  const locked = p.draft.status !== "draft";
  const template = p.templates.find((t) => t.id === templateId) ?? p.templates[0];
  const terms = p.terms[template.terms_version];

  // Keep the URL's step in sync without a server round trip.
  function go(s: Step) {
    setStep(s);
    const u = new URL(window.location.href);
    u.searchParams.set("step", s);
    window.history.replaceState(null, "", u);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---------- Autosave ----------
  const first = useRef(true);
  useEffect(() => {
    if (first.current || locked) {
      first.current = false;
      return;
    }
    setSave({ state: "saving" });
    const t = setTimeout(async () => {
      const r = await saveDraft(p.sheetId, { sections, area, opening_statuses: statuses, checklist, notes, extra: { ...extra, photos: (extra.photos ?? []).map(({ path, caption }) => ({ path, caption })) } });
      setSave(r.ok ? { state: "saved" } : { state: "error", msg: r.error });
    }, 600);
    return () => clearTimeout(t);
  }, [sections, area, statuses, checklist, notes, extra, p.sheetId, locked]);

  const firstIssues = useRef(true);
  useEffect(() => {
    if (firstIssues.current || locked) {
      firstIssues.current = false;
      return;
    }
    setSave({ state: "saving" });
    const t = setTimeout(async () => {
      const r = await saveIssues(p.sheetId, issues.map((x) => ({ id: x.id, check_index: x.check_index, opening_id: x.opening_id, problem: x.problem, cause: x.cause, next_step: x.next_step, details: x.details, photos: x.photos })));
      setSave(r.ok ? { state: "saved" } : { state: "error", msg: r.error });
    }, 700);
    return () => clearTimeout(t);
  }, [issues, p.sheetId, locked]);

  async function addMark(s: Stroke) {
    const next = [...marks, s];
    setMarks(next);
    const r = await saveMarks(p.sheetId, next);
    if (!r.ok) setSave({ state: "error", msg: r.error });
  }
  async function setAllMarks(next: Stroke[]) {
    setMarks(next);
    const r = await saveMarks(p.sheetId, next);
    if (!r.ok) setSave({ state: "error", msg: r.error });
  }

  // ---------- Derived ----------
  const draft: SheetDraft = { ...p.draft, sections, area, openingStatuses: statuses, checklist, issues, notes, extra, marks };
  const model = buildPaper({ setup: p.setup, template, terms, draft });
  const openings = useMemo(() => paperOpenings(p.setup, { area, openingStatuses: statuses }), [p.setup, area, statuses]);
  const unexplained = sections.includes("checklist") ? unexplainedChecklistItems(template.definition.checklist.length, checklist, issues) : [];

  const shared = { p, template, sections, setSections, setTemplateId, locked, go };

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="min-w-0 space-y-5">
        <StepTabs step={step} go={go} />
        <SaveState save={save} locked={locked} status={p.draft.status} />
        {step === "template" && <TemplateStep {...shared} />}
        {step === "area" && (
          <AreaStep
            setup={p.setup}
            template={template}
            sections={sections}
            area={area}
            setArea={setArea}
            openings={openings}
            statuses={statuses}
            setStatuses={setStatuses}
            checklist={checklist}
            setChecklist={setChecklist}
            issues={issues}
            setIssues={setIssues}
            notes={notes}
            setNotes={setNotes}
            extra={extra}
            setExtra={setExtra}
            sheetId={p.sheetId}
            completion={model.completion}
            unexplained={unexplained}
            locked={locked}
            go={go}
          />
        )}
        {step === "sign" && (
          <SignStep
            sheetId={p.sheetId}
            jobId={p.jobId}
            status={p.draft.status}
            sent={p.sent}
            unexplained={unexplained.length}
            notes={notes}
            setNotes={setNotes}
            openingsCount={openings.length}
            go={go}
            refresh={() => router.refresh()}
          />
        )}
      </div>

      <div className="min-w-0 xl:sticky xl:top-20">
        <Preview model={model} marks={marks} pen={pen} setPen={setPen} onStroke={addMark} setAllMarks={setAllMarks} locked={locked} />
      </div>
    </div>
  );
}

// ---------- Pieces ----------

function StepTabs({ step, go }: { step: Step; go: (s: Step) => void }) {
  const tabs: [Step, string][] = [
    ["template", "1 Template"],
    ["area", "2 Area"],
    ["sign", "3 Sign"],
  ];
  return (
    <nav aria-label="Sheet steps" className="flex flex-wrap gap-1.5">
      {tabs.map(([k, label]) => (
        <button
          key={k}
          type="button"
          onClick={() => go(k)}
          aria-current={step === k ? "step" : undefined}
          className={`min-h-11 rounded-2xl px-4 text-sm font-semibold transition-colors duration-150 ${
            step === k ? "bg-brand text-black" : "border border-line text-ink hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
          }`}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

function SaveState({ save, locked, status }: { save: { state: string; msg?: string }; locked: boolean; status: string }) {
  if (locked)
    return (
      <p className="rounded-2xl border border-line px-4 py-3 text-sm text-mute">
        {status === "sent" ? "Emailed for signature. The sheet can't be changed while the GC reviews it." : "This sheet is locked. A fix needs a new sheet linked to it (History → Start a corrected sheet)."}
      </p>
    );
  const text = save.state === "saving" ? "Saving…" : save.state === "saved" ? "Saved" : save.state === "error" ? save.msg : "Changes save automatically";
  return (
    <p role={save.state === "error" ? "alert" : "status"} className={`text-sm ${save.state === "error" ? "font-medium text-red-400 light:text-red-700" : "text-mute"}`}>
      {text}
    </p>
  );
}

function Card({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Chip({ on, onClick, children, disabled, label }: { on: boolean; onClick: () => void; children: ReactNode; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      aria-label={label}
      className={`min-h-11 rounded-xl border px-3.5 text-sm font-semibold transition-colors duration-150 disabled:opacity-50 ${
        on ? "border-brand bg-brand text-black" : "border-field-line bg-field text-ink hover:border-brand/60"
      }`}
    >
      {children}
    </button>
  );
}

// ---------- 1 Template ----------

function TemplateStep({
  p,
  template,
  sections,
  setSections,
  setTemplateId,
  locked,
  go,
}: {
  p: Props;
  template: Template;
  sections: SectionKey[];
  setSections: (s: SectionKey[]) => void;
  setTemplateId: (id: string) => void;
  locked: boolean;
  go: (s: Step) => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const move = (i: number, d: -1 | 1) => {
    const s = [...sections];
    [s[i], s[i + d]] = [s[i + d], s[i]];
    setSections(s);
  };
  return (
    <>
      <Card title="Base template">
        <div className="grid gap-2">
          {p.templates.map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={locked || pending}
              onClick={() =>
                start(async () => {
                  setError(null);
                  const r = await setTemplate(p.sheetId, t.id);
                  if (!r.ok) return setError(r.error);
                  setTemplateId(t.id);
                  setSections(r.sections);
                })
              }
              aria-pressed={t.id === template.id}
              className={`min-h-14 rounded-2xl border px-4 py-3 text-left transition-colors duration-150 disabled:opacity-60 ${
                t.id === template.id ? "border-brand bg-brand/[0.12]" : "border-line hover:border-brand/50"
              }`}
            >
              <span className="block font-semibold text-ink">{t.name}</span>
              <span className="block text-sm text-mute">{t.definition.sections.map(sectionLabel).join(" · ")}</span>
            </button>
          ))}
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-medium text-red-400 light:text-red-700">{error}</p>}
        <p className="mt-3 text-sm text-mute">Header, notes, issues, acknowledgment, terms and signatures are locked on every sheet. Only the sections below change.</p>
      </Card>

      <Card title="Sections on this sheet" aside={<span className="text-sm text-mute">{sections.length}</span>}>
        <ol className="grid gap-1.5">
          <LockedRow label="Header" />
          {sections.map((k, i) => (
            <li key={k} className="flex min-h-12 items-center gap-2 rounded-xl border border-line px-3">
              <span className="w-6 text-sm font-semibold text-mute">{i + 1}</span>
              <span className="flex-1 font-medium text-ink">{sectionLabel(k)}</span>
              <IconBtn label={`Move ${sectionLabel(k)} up`} disabled={locked || i === 0} onClick={() => move(i, -1)} d="M6 15l6-6 6 6" />
              <IconBtn label={`Move ${sectionLabel(k)} down`} disabled={locked || i === sections.length - 1} onClick={() => move(i, 1)} d="M6 9l6 6 6-6" />
              <IconBtn label={`Remove ${sectionLabel(k)}`} disabled={locked} onClick={() => setSections(sections.filter((x) => x !== k))} d="M6 6l12 12M18 6L6 18" />
            </li>
          ))}
          <LockedRow label="Damage, missing parts and issues (shown when any exist)" />
          <LockedRow label="Notes" />
          <LockedRow label="Acknowledgment, terms and signatures" />
        </ol>
      </Card>

      <Card title="Section library">
        <div className="grid gap-2 sm:grid-cols-2">
          {SECTION_LIBRARY.filter((s) => !sections.includes(s.key)).map((s) => (
            <button
              key={s.key}
              type="button"
              disabled={locked}
              onClick={() => setSections([...sections, s.key])}
              className="min-h-14 rounded-2xl border border-dashed border-field-line px-4 py-2.5 text-left transition-colors duration-150 hover:border-brand disabled:opacity-60"
            >
              <span className="block font-semibold text-ink">+ {s.label}</span>
              <span className="block text-sm text-mute">{s.note}</span>
            </button>
          ))}
          {SECTION_LIBRARY.every((s) => sections.includes(s.key)) && <p className="text-sm text-mute">Every section is on the sheet.</p>}
        </div>
      </Card>
      <Button arrow onClick={() => go("area")} className="w-full sm:w-auto">
        Next: pick the area
      </Button>
    </>
  );
}

function LockedRow({ label }: { label: string }) {
  return (
    <li className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-line px-3 text-sm text-mute">
      <svg viewBox="0 0 24 24" className="size-4 flex-none" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
      {label} (locked)
    </li>
  );
}

function IconBtn({ label, onClick, disabled, d }: { label: string; onClick: () => void; disabled?: boolean; d: string }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="grid size-11 place-items-center rounded-xl text-ink hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] disabled:opacity-30">
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    </button>
  );
}

// ---------- 2 Area ----------

function AreaStep(a: {
  setup: JobSetup;
  template: Template;
  sections: SectionKey[];
  area: SheetDraft["area"];
  setArea: (x: SheetDraft["area"]) => void;
  openings: ReturnType<typeof paperOpenings>;
  statuses: Record<string, OpeningStatus>;
  setStatuses: (x: Record<string, OpeningStatus>) => void;
  checklist: Record<string, boolean>;
  setChecklist: (x: Record<string, boolean>) => void;
  issues: (Issue & { photoUrls?: string[] })[];
  setIssues: (x: (Issue & { photoUrls?: string[] })[]) => void;
  notes: string;
  setNotes: (s: string) => void;
  extra: SheetExtra;
  setExtra: (x: SheetExtra) => void;
  sheetId: string;
  completion: { complete: boolean; text: string } | null;
  unexplained: number[];
  locked: boolean;
  go: (s: Step) => void;
}) {
  const { setup, area, setArea, locked } = a;
  const [planIdx, setPlanIdx] = useState(0);
  const roomsOf = (floorId: string) => setup.rooms.filter((r) => r.floor_id === floorId).sort((x, y) => x.sort - y.sort);
  const countIn = (roomIds: string[]) => setup.openings.filter((o) => roomIds.includes(o.room_id)).length;

  function toggleFloor(floorId: string) {
    const on = area.floorIds.includes(floorId);
    const roomIds = new Set(roomsOf(floorId).map((r) => r.id));
    setArea({ floorIds: on ? area.floorIds.filter((f) => f !== floorId) : [...area.floorIds, floorId], roomIds: area.roomIds.filter((r) => !roomIds.has(r)) });
  }
  function toggleRoom(floorId: string, roomId: string) {
    if (area.floorIds.includes(floorId)) {
      // Unpicking one room of a picked floor: keep the floor's other rooms.
      setArea({ floorIds: area.floorIds.filter((f) => f !== floorId), roomIds: [...area.roomIds, ...roomsOf(floorId).map((r) => r.id).filter((id) => id !== roomId)] });
      return;
    }
    const on = area.roomIds.includes(roomId);
    setArea({ floorIds: area.floorIds, roomIds: on ? area.roomIds.filter((r) => r !== roomId) : [...area.roomIds, roomId] });
  }
  const roomOn = (floorId: string, roomId: string) => area.floorIds.includes(floorId) || area.roomIds.includes(roomId);

  const roomIds = new Set(a.openings.map((o) => o.roomId));
  const plans = setup.plans.filter((pl) => pl.roomIds.some((id) => roomIds.has(id)));
  const plan = plans[Math.min(planIdx, plans.length - 1)];

  // Issues
  const updIssue = (id: string, patch: Partial<Issue>) => a.setIssues(a.issues.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const newIssue = (check: number | null, problem: IssueProblem): Issue => ({
    id: uid(),
    check_index: check,
    opening_id: null,
    problem,
    cause: "not_sure",
    next_step: "repair_on_site",
    details: "",
    photos: [],
  });
  const items = a.template.definition.checklist;

  return (
    <>
      <Card title="Area from the job setup" aside={<span className="text-sm text-mute">{setup.openings.length} openings</span>}>
        <div className="space-y-4">
          {setup.floors.map((f) => {
            const rooms = roomsOf(f.id);
            return (
              <div key={f.id}>
                <Chip on={area.floorIds.includes(f.id)} onClick={() => toggleFloor(f.id)} disabled={locked} label={`${f.name}, all rooms`}>
                  {f.name} · {countIn(rooms.map((r) => r.id))}
                </Chip>
                <div className="mt-2 flex flex-wrap gap-1.5 pl-1">
                  {rooms.map((r) => (
                    <Chip key={r.id} on={roomOn(f.id, r.id)} onClick={() => toggleRoom(f.id, r.id)} disabled={locked}>
                      {r.name}
                    </Chip>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Openings in this area" aside={<span className="text-sm text-mute">Tap status to change</span>}>
        {a.openings.length === 0 ? (
          <p className="text-sm text-mute">Pick a floor or rooms above.</p>
        ) : (
          <ul className="divide-y divide-line">
            {a.openings.map((o) => (
              <li key={o.id} className="flex min-h-14 items-center justify-between gap-3 py-1.5">
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">
                    {o.mark} <span className="font-normal text-mute">· {o.room}</span>
                  </span>
                  <span className="block truncate text-sm text-mute">
                    {o.type} · {o.size}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => a.setStatuses({ ...a.statuses, [o.id]: nextStatus(o.status) })}
                  aria-label={`${o.mark} status: ${OPENING_STATUS_LABEL[o.status]}. Tap to change.`}
                  className={`min-h-11 w-28 flex-none rounded-xl border text-sm font-semibold ${
                    o.status === "installed"
                      ? "border-white/35 bg-white/10 text-white light:border-black/30 light:bg-black/5 light:text-black"
                      : o.status === "punch"
                        ? "border-brand bg-brand/20 text-[#ffb366] light:text-[#8a4300]"
                        : "border-line text-mute"
                  }`}
                >
                  {OPENING_STATUS_LABEL[o.status]}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {a.sections.includes("plan") && (
        <Card title="Floor plan markup">
          {!plan ? (
            <p className="text-sm text-mute">{a.openings.length ? "No plan sheet uploaded for these rooms yet." : "Pick an area to see its plan sheet."}</p>
          ) : (
            <>
              {plans.length > 1 && (
                <div role="tablist" aria-label="Plan sheets" className="mb-3 flex flex-wrap gap-1.5">
                  {plans.map((pl, i) => (
                    <Chip key={pl.id} on={pl.id === plan.id} onClick={() => setPlanIdx(i)}>
                      {pl.label.split(" ")[0]}
                    </Chip>
                  ))}
                </div>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={plan.url} alt={`Plan sheet ${plan.label}`} className="w-full rounded-xl bg-white" />
              <p className="mt-2 text-sm text-mute">{plan.label}. Mark it up with “Draw on sheet” in the preview.</p>
            </>
          )}
        </Card>
      )}

      {a.sections.includes("checklist") && (
        <Card title="Install checklist">
          <ul className="space-y-2">
            {items.map((text, i) => {
              const on = !!a.checklist[String(i)];
              const why = a.unexplained.includes(i);
              const linked = a.issues.some((x) => x.check_index === i);
              return (
                <li key={i}>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      const r = toggleChecklistItem(a.checklist, a.issues, i);
                      a.setChecklist(r.checklist);
                      if (r.removedIssues.length) a.setIssues(r.issues);
                    }}
                    aria-pressed={on}
                    className="flex min-h-12 w-full items-center gap-3 rounded-xl px-1 text-left"
                  >
                    <span className={`grid size-7 flex-none place-items-center rounded-lg border-2 text-sm font-bold ${on ? "border-brand bg-brand text-black" : "border-field-line"}`}>{on ? "✓" : ""}</span>
                    <span className="font-medium text-ink">{text}</span>
                  </button>
                  {!on && (
                    <div className={`ml-10 rounded-xl border px-3 py-2 text-sm ${why ? "border-red-400/60 text-red-300 light:text-red-700" : "border-line text-mute"}`}>
                      {linked ? (
                        why ? "Add details to the linked issue below: why it isn't done and how we fix it." : "Explained in the issues below."
                      ) : (
                        <button type="button" disabled={locked} onClick={() => a.setIssues([...a.issues, newIssue(i, i === 3 ? "wont_operate" : i === 4 ? "damaged" : "other")])} className="min-h-11 text-left font-semibold underline underline-offset-2">
                          Not checked. Explain why and how we fix it
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card title="Damage, missing parts and issues" aside={<span className="text-sm text-mute">{a.issues.length} open</span>}>
        <p className="mb-3 text-sm text-mute">Anything damaged, missing or not working: what it is, what caused it and the plan to fix it, so the GC signs off on everything else.</p>
        <div className="space-y-3">
          {a.issues.map((x, n) => (
            <IssueEditor key={x.id} n={n + 1} issue={x} openings={a.openings} checklistItem={x.check_index !== null ? items[x.check_index] : null} upd={(patch) => updIssue(x.id, patch)} remove={() => a.setIssues(a.issues.filter((y) => y.id !== x.id))} sheetId={a.sheetId} locked={locked} />
          ))}
        </div>
        <Button variant="secondary" className="mt-3" disabled={locked} onClick={() => a.setIssues([...a.issues, newIssue(null, "damaged")])}>
          + Add damaged or missing item
        </Button>
      </Card>

      {a.sections.includes("materials") && <MaterialsEditor extra={a.extra} setExtra={a.setExtra} locked={locked} />}
      {a.sections.includes("tm") && <TmEditor extra={a.extra} setExtra={a.setExtra} locked={locked} />}
      {a.sections.includes("photos") && <PhotosEditor extra={a.extra} setExtra={a.setExtra} sheetId={a.sheetId} locked={locked} />}

      <Card title="Notes (on every sheet)">
        <label className="block">
          <span className="sr-only">Notes</span>
          <textarea value={a.notes} disabled={locked} onChange={(e) => a.setNotes(e.target.value)} rows={4} className="input" placeholder="Anything the GC or office should know about this area." />
        </label>
      </Card>

      {a.completion && (
        <p className={`rounded-2xl border-2 px-4 py-3 font-semibold ${a.completion.complete ? "border-emerald-500 text-emerald-300 light:text-emerald-800" : "border-red-500 text-red-300 light:text-red-700"}`}>{a.completion.text}</p>
      )}

      <Button arrow onClick={() => a.go("sign")} className="w-full sm:w-auto">
        Next: walk and sign
      </Button>
    </>
  );
}

function IssueEditor({
  n,
  issue,
  openings,
  checklistItem,
  upd,
  remove,
  sheetId,
  locked,
}: {
  n: number;
  issue: Issue & { photoUrls?: string[] };
  openings: ReturnType<typeof paperOpenings>;
  checklistItem: string | null;
  upd: (p: Partial<Issue & { photoUrls?: string[] }>) => void;
  remove: () => void;
  sheetId: string;
  locked: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const missingDetails = checklistItem !== null && !issue.details.trim();
  return (
    <div className="rounded-2xl border border-line p-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="font-semibold text-ink">
          Issue {n} <span className="font-normal text-mute">· {checklistItem ? `from checklist: ${checklistItem}` : "added by hand"}</span>
        </p>
        <Button variant="ghost" size="sm" onClick={remove} disabled={locked}>
          Remove
        </Button>
      </div>
      <label className="block">
        <span className="text-sm font-medium text-ink">Which opening</span>
        <select value={issue.opening_id ?? ""} disabled={locked} onChange={(e) => upd({ opening_id: e.target.value || null })} className="input mt-1">
          <option value="">Whole area</option>
          {openings.map((o) => (
            <option key={o.id} value={o.id}>
              {o.mark} · {o.room}
            </option>
          ))}
        </select>
      </label>
      <ChipRow label="What is wrong" options={PROBLEM_LABEL} value={issue.problem} onChange={(v) => upd({ problem: v as IssueProblem })} locked={locked} />
      <ChipRow label="Cause" options={CAUSE_LABEL} value={issue.cause} onChange={(v) => upd({ cause: v as IssueCause })} locked={locked} />
      <ChipRow label="How we move forward" options={NEXT_STEP_LABEL} value={issue.next_step} onChange={(v) => upd({ next_step: v as IssueNextStep })} locked={locked} />
      <label className="mt-3 block">
        <span className="text-sm font-medium text-ink">Details{checklistItem ? " (required: why, and how we fix it)" : ""}</span>
        <textarea value={issue.details} disabled={locked} onChange={(e) => upd({ details: e.target.value })} rows={2} aria-invalid={missingDetails || undefined} className={`input mt-1 ${missingDetails ? "!border-red-400" : ""}`} />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(issue.photoUrls ?? []).map((u) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={u} src={u} alt="" className="size-16 rounded-lg object-cover" />
        ))}
        <label className={`btn btn-secondary btn-sm cursor-pointer ${locked || uploading ? "pointer-events-none opacity-60" : ""}`}>
          {uploading ? "Uploading…" : "+ Photo"}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            disabled={locked}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setUploading(true);
              setErr(null);
              const fd = new FormData();
              fd.set("file", f);
              const r = await uploadPhoto(sheetId, fd);
              setUploading(false);
              e.target.value = "";
              if (!r.ok) return setErr(r.error);
              upd({ photos: [...issue.photos, r.path], photoUrls: [...(issue.photoUrls ?? []), r.url] });
            }}
          />
        </label>
        {err && <span role="alert" className="text-sm text-red-400 light:text-red-700">{err}</span>}
      </div>
    </div>
  );
}

function ChipRow<T extends string>({ label, options, value, onChange, locked }: { label: string; options: Record<T, string>; value: T; onChange: (v: T) => void; locked: boolean }) {
  return (
    <fieldset className="mt-3">
      <legend className="text-sm font-medium text-ink">{label}</legend>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {(Object.keys(options) as T[]).map((k) => (
          <Chip key={k} on={k === value} onClick={() => onChange(k)} disabled={locked}>
            {options[k]}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

function MaterialsEditor({ extra, setExtra, locked }: { extra: SheetExtra; setExtra: (x: SheetExtra) => void; locked: boolean }) {
  const rows = extra.materials ?? [];
  const set = (i: number, k: "product" | "delivered" | "damaged", v: string) => setExtra({ ...extra, materials: rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)) });
  return (
    <Card title="Materials received">
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_72px_72px_44px] items-end gap-2">
            <input aria-label={`Product ${i + 1}`} value={r.product} disabled={locked} onChange={(e) => set(i, "product", e.target.value)} placeholder="Product" className="input" />
            <input aria-label={`Delivered ${i + 1}`} value={r.delivered} disabled={locked} onChange={(e) => set(i, "delivered", e.target.value)} placeholder="Qty" inputMode="numeric" className="input" />
            <input aria-label={`Damaged ${i + 1}`} value={r.damaged} disabled={locked} onChange={(e) => set(i, "damaged", e.target.value)} placeholder="Dmg" inputMode="numeric" className="input" />
            <IconBtn label={`Remove row ${i + 1}`} disabled={locked} onClick={() => setExtra({ ...extra, materials: rows.filter((_, j) => j !== i) })} d="M6 6l12 12M18 6L6 18" />
          </div>
        ))}
      </div>
      <Button variant="secondary" size="sm" className="mt-3" disabled={locked} onClick={() => setExtra({ ...extra, materials: [...rows, { product: "", delivered: "", damaged: "0" }] })}>
        + Add product
      </Button>
    </Card>
  );
}

function TmEditor({ extra, setExtra, locked }: { extra: SheetExtra; setExtra: (x: SheetExtra) => void; locked: boolean }) {
  const tm = extra.tm ?? { description: "", hours: "", materials: "" };
  const set = (k: keyof typeof tm, v: string) => setExtra({ ...extra, tm: { ...tm, [k]: v } });
  return (
    <Card title="Extra work (T&M)">
      <label className="block">
        <span className="text-sm font-medium text-ink">Work description</span>
        <textarea value={tm.description} disabled={locked} onChange={(e) => set("description", e.target.value)} rows={2} className="input mt-1" />
      </label>
      <label className="mt-3 block">
        <span className="text-sm font-medium text-ink">Crew hours</span>
        <input value={tm.hours} disabled={locked} onChange={(e) => set("hours", e.target.value)} className="input mt-1" placeholder="e.g. 2 installers × 3 h" />
      </label>
      <label className="mt-3 block">
        <span className="text-sm font-medium text-ink">Materials used</span>
        <textarea value={tm.materials} disabled={locked} onChange={(e) => set("materials", e.target.value)} rows={2} className="input mt-1" />
      </label>
    </Card>
  );
}

function PhotosEditor({ extra, setExtra, sheetId, locked }: { extra: SheetExtra; setExtra: (x: SheetExtra) => void; sheetId: string; locked: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const photos = extra.photos ?? [];
  return (
    <Card title="Photos" aside={<span className="text-sm text-mute">{photos.length}</span>}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {photos.map((ph, i) => (
          <figure key={ph.path} className="rounded-xl border border-line p-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ph.url} alt={ph.caption || `Photo ${i + 1}`} className="h-28 w-full rounded-lg object-cover" />
            <input aria-label={`Caption for photo ${i + 1}`} value={ph.caption ?? ""} disabled={locked} onChange={(e) => setExtra({ ...extra, photos: photos.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)) })} placeholder="Caption" className="input mt-1.5 !py-2 !text-sm" />
            <Button variant="ghost" size="sm" disabled={locked} onClick={() => setExtra({ ...extra, photos: photos.filter((_, j) => j !== i) })}>
              Remove
            </Button>
          </figure>
        ))}
      </div>
      <label className={`btn btn-secondary btn-sm mt-3 cursor-pointer ${locked || busy ? "pointer-events-none opacity-60" : ""}`}>
        {busy ? "Uploading…" : "+ Add photos"}
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={locked}
          onChange={async (e) => {
            const files = [...(e.target.files ?? [])];
            if (!files.length) return;
            setBusy(true);
            setErr(null);
            const added: NonNullable<SheetExtra["photos"]> = [];
            for (const f of files) {
              const fd = new FormData();
              fd.set("file", f);
              const r = await uploadPhoto(sheetId, fd);
              if (!r.ok) {
                setErr(r.error);
                break;
              }
              added.push({ path: r.path, url: r.url, caption: "" });
            }
            setBusy(false);
            e.target.value = "";
            setExtra({ ...extra, photos: [...photos, ...added] });
          }}
        />
      </label>
      {err && <p role="alert" className="mt-2 text-sm text-red-400 light:text-red-700">{err}</p>}
    </Card>
  );
}

// ---------- 3 Sign ----------

function SignStep(s: {
  sheetId: string;
  jobId: string;
  status: SheetDraft["status"];
  sent: Props["sent"];
  unexplained: number;
  notes: string;
  setNotes: (n: string) => void;
  openingsCount: number;
  go: (s: Step) => void;
  refresh: () => void;
}) {
  const [method, setMethod] = useState<SignMethod>("gc_phone");
  const [name, setName] = useState("");
  const [terms, setTerms] = useState(false);
  const [sig, setSig] = useState<SignatureStrokes>({ w: 600, h: 200, strokes: [] });
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState<string>(UNSIGNED_REASONS[0]);
  const [qr, setQr] = useState<{ url: string; qr: string } | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();

  // While the GC has the QR link, check for their signature.
  useEffect(() => {
    if (!qr) return;
    const t = setInterval(s.refresh, 4000);
    return () => clearInterval(t);
  }, [qr, s]);

  if (s.status === "signed" || s.status === "deemed_accepted") {
    return (
      <div className="card space-y-3 p-5">
        <p className="text-lg font-semibold text-ink">Signed and locked.</p>
        <p className="text-mute">The PDF with the marks and signature was emailed to the GC and the office and filed under this job.</p>
        <a className="btn btn-primary" href={`/sign-offs/${s.jobId}?tab=history`}>
          View in history and share
        </a>
      </div>
    );
  }
  if (s.status === "sent") {
    return (
      <div className="card space-y-3 p-5">
        <p className="text-lg font-semibold text-ink">Emailed for signature</p>
        <p className="text-mute">
          Sent to {s.sent?.name} ({s.sent?.email}). If it isn&apos;t signed or disputed in writing, it&apos;s deemed accepted after {s.sent?.deadline}.
        </p>
        <a className="btn btn-primary" href={`/sign-offs/${s.jobId}?tab=unsigned`}>
          Track it in Unsigned
        </a>
      </div>
    );
  }

  const blockers = signBlockers({ signerName: name, signatureStrokeCount: sig.strokes.length, termsAccepted: terms, unexplainedCount: s.unexplained, status: s.status });
  const methods: { key: SignMethod; title: string; sub: string }[] = [
    { key: "gc_phone", title: "GC's own phone", sub: "Show a QR code. Opens only this sheet, no login." },
    { key: "foreman_phone", title: "Foreman's phone", sub: "Hand this phone to the GC to sign here." },
    { key: "email", title: "Email for signature", sub: "GC not on site, refused, or wants to review." },
  ];

  return (
    <>
      <div className="card p-4 sm:p-5">
        <h2 className="mb-3 text-[15px] font-semibold text-ink">Who signs, on which device?</h2>
        <div className="grid gap-2">
          {methods.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setMethod(m.key);
                setMsg(null);
              }}
              aria-pressed={method === m.key}
              className={`min-h-14 rounded-2xl border px-4 py-3 text-left ${method === m.key ? "border-brand bg-brand/[0.12]" : "border-line hover:border-brand/50"}`}
            >
              <span className="block font-semibold text-ink">{m.title}</span>
              <span className="block text-sm text-mute">{m.sub}</span>
            </button>
          ))}
        </div>
      </div>

      {s.unexplained > 0 && (
        <div role="alert" className="rounded-2xl border border-red-400/60 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-200 light:bg-red-50 light:text-red-800">
          {s.unexplained} checklist {s.unexplained === 1 ? "item is" : "items are"} not checked and not explained.{" "}
          <button type="button" className="underline underline-offset-2" onClick={() => s.go("area")}>
            Go back to Area
          </button>{" "}
          and add the reason and fix plan before signing.
        </div>
      )}
      {s.openingsCount === 0 && <p className="text-sm text-mute">Tip: no area is picked yet, so the sheet lists no openings.</p>}

      {method === "foreman_phone" && (
        <div className="card space-y-4 p-4 sm:p-5">
          <NameField value={name} onChange={setName} />
          <NotesField value={s.notes} onChange={s.setNotes} />
          <TermsBox checked={terms} onChange={setTerms} />
          <SignatureField onChange={setSig} />
          <Blockers list={blockers} />
          <Button
            className="w-full"
            disabled={blockers.length > 0 || pending}
            busy={pending}
            onClick={() =>
              start(async () => {
                setMsg(null);
                const r = await signOnForemanPhone(s.sheetId, { name, termsAccepted: terms, strokes: sig, notes: s.notes });
                if (!r.ok) return setMsg({ kind: "error", text: r.error });
                s.refresh();
              })
            }
          >
            {pending ? "Signing, building the PDF…" : "Sign and lock"}
          </Button>
        </div>
      )}

      {method === "gc_phone" && (
        <div className="card space-y-4 p-4 sm:p-5">
          <p className="text-sm text-mute">The GC scans this on site. It opens only this sheet on their phone, with no portal key. They walk each room, tap Accept, draw on the sheet if needed, and sign with their own finger.</p>
          {qr ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr.qr} alt="QR code that opens this sheet for signing" className="mx-auto size-64 rounded-xl bg-white p-2" />
              <p className="break-all text-center text-sm text-mute">{qr.url}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => navigator.clipboard.writeText(qr.url).then(() => setMsg({ kind: "ok", text: "Link copied." }))}>
                  Copy link
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setQr(null)}>
                  Hide QR code
                </Button>
              </div>
              <p role="status" className="text-center text-sm text-mute">
                Waiting for the GC to sign. This page updates when they do. The link works once and expires in 24 hours.
              </p>
            </>
          ) : (
            <Button
              className="w-full"
              disabled={pending || s.unexplained > 0}
              busy={pending}
              onClick={() =>
                start(async () => {
                  const r = await createGcPhoneLink(s.sheetId);
                  if (!r.ok) return setMsg({ kind: "error", text: r.error });
                  setQr({ url: r.url, qr: r.qr });
                })
              }
            >
              Show QR code
            </Button>
          )}
        </div>
      )}

      {method === "email" && (
        <div className="card space-y-4 p-4 sm:p-5">
          <NameField value={name} onChange={setName} />
          <label className="block">
            <span className="text-sm font-medium text-ink">GC email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="input mt-1" placeholder="super@example.com" />
          </label>
          <fieldset>
            <legend className="text-sm font-medium text-ink">Why it wasn&apos;t signed on site</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {UNSIGNED_REASONS.map((r) => (
                <Chip key={r} on={reason === r} onClick={() => setReason(r)}>
                  {r}
                </Chip>
              ))}
            </div>
          </fieldset>
          <p className="text-sm text-mute">The GC gets a link that opens only this sheet. Reminders go out on business days 2 and 4. If they don&apos;t sign or dispute in writing within 5 business days, it&apos;s deemed accepted and the crew keeps moving.</p>
          <Button
            className="w-full"
            disabled={pending || !name.trim() || !email.trim() || s.unexplained > 0}
            busy={pending}
            onClick={() =>
              start(async () => {
                const r = await sendForSignature(s.sheetId, { name, email, reason });
                if (!r.ok) return setMsg({ kind: "error", text: r.error });
                setMsg({ kind: "ok", text: r.emailed ? `Emailed. Deemed accepted after ${r.deadline} if not signed or disputed.` : `Saved as sent, but the email didn't go out: ${r.note}` });
                s.refresh();
              })
            }
          >
            Email for signature
          </Button>
        </div>
      )}

      {msg && (
        <p role={msg.kind === "error" ? "alert" : "status"} className={`rounded-2xl border px-4 py-3 text-sm font-medium ${msg.kind === "error" ? "border-red-400/60 text-red-300 light:text-red-700" : "border-line text-ink"}`}>
          {msg.text}
        </p>
      )}
    </>
  );
}

// ---------- Preview with pen layer ----------

export function Preview({
  model,
  marks,
  pen,
  setPen,
  onStroke,
  setAllMarks,
  locked,
}: {
  model: ReturnType<typeof buildPaper>;
  marks: Stroke[];
  pen: boolean;
  setPen: (b: boolean) => void;
  onStroke: (s: Stroke) => void;
  setAllMarks: (s: Stroke[]) => void;
  locked: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.6);
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setZoom(Math.min(1, el.clientWidth / PAPER_WIDTH)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <section aria-label="Sheet preview" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-ink">Live preview · {model.number}</h2>
        {!locked && (
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant={pen ? "primary" : "secondary"} onClick={() => setPen(!pen)} aria-pressed={pen}>
              {pen ? "Done drawing" : "Draw on sheet"}
            </Button>
            <Button size="sm" variant="secondary" disabled={!marks.length} onClick={() => setAllMarks(marks.slice(0, -1))}>
              Undo
            </Button>
            <Button size="sm" variant="secondary" disabled={!marks.length} onClick={() => setAllMarks([])}>
              Clear marks
            </Button>
          </div>
        )}
      </div>
      {pen && <p className="text-sm text-brand light:text-[#8a4300]">Red pen is on. Circle openings, draw arrows or write notes on the sheet.</p>}
      <div ref={box} className="overflow-hidden rounded-2xl border border-line bg-white">
        <div style={{ zoom }}>
          <SheetPaper model={model} overlay={<PenLayer strokes={marks} active={pen && !locked} onStroke={onStroke} />} />
        </div>
      </div>
    </section>
  );
}

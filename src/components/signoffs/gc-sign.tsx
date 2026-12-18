"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { gcDispute, gcSign } from "@/app/s/actions";
import { Button } from "@/components/button";
import { formatLong } from "@/lib/dates";
import type { Stroke } from "@/lib/signoffs/model";
import { signBlockers } from "@/lib/signoffs/rules";
import type { PaperModel, PaperOpening, SignatureStrokes } from "@/lib/signoffs/view";
import { Blockers, NotesField, TermsBox } from "./sign-fields";
import { PenLayer } from "./pen-layer";
import { PAPER_WIDTH, SheetPaper } from "./sheet-paper";
import { SignatureField } from "./signature-field";

type Room = { id: string; name: string; floor: string; openings: PaperOpening[] };

export function GcSign(p: {
  token: string;
  model: PaperModel;
  rooms: Room[];
  openings: { id: string; mark: string; room: string }[];
  defaultName: string;
  defaultContact: string;
  deadline: string | null;
  blocked: number;
}) {
  const [accepted, setAccepted] = useState<string[]>([]);
  const [marks, setMarks] = useState<Stroke[]>([]);
  const [pen, setPen] = useState(false);
  const [mode, setMode] = useState<"sign" | "dispute">("sign");
  const [name, setName] = useState(p.defaultName);
  const [contact, setContact] = useState(p.defaultContact);
  const [notes, setNotes] = useState(p.model.notes);
  const [terms, setTerms] = useState(false);
  const [sig, setSig] = useState<SignatureStrokes>({ w: 600, h: 200, strokes: [] });
  const [disputeText, setDisputeText] = useState("");
  const [disputed, setDisputed] = useState<string[]>([]);
  const [done, setDone] = useState<null | { kind: "signed" | "disputed"; text: string }>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const allAccepted = accepted.length === p.rooms.length;
  const blockers = [
    ...(allAccepted ? [] : [`Accept every room (${accepted.length} of ${p.rooms.length}).`]),
    ...signBlockers({ signerName: name, signatureStrokeCount: sig.strokes.length, termsAccepted: terms, unexplainedCount: p.blocked, status: "draft" }),
  ];
  const model = { ...p.model, notes };

  if (done) {
    return (
      <div className="card mx-auto max-w-lg space-y-2 p-6 text-center" role="status">
        <h1 className="font-display text-2xl text-ink">{done.kind === "signed" ? "Signed. Thank you." : "Dispute sent"}</h1>
        <p className="text-mute">{done.text}</p>
      </div>
    );
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="min-w-0 space-y-5">
        <div>
          <h1 className="font-display text-[clamp(24px,6vw,34px)] leading-tight text-ink">
            {p.model.number} · {p.model.templateName}
          </h1>
          <p className="mt-1 text-mute">
            {p.model.job.name} · {p.model.areaLabel}
          </p>
          {p.deadline && (
            <p className="mt-2 text-sm text-mute">
              Please sign, or dispute specific items, by {formatLong(p.deadline)}. After that the work listed is considered accepted (clause 5 of the terms).
            </p>
          )}
        </div>

        <section className="card p-4 sm:p-5">
          <h2 className="mb-1 text-[15px] font-semibold text-ink">1. Walk the rooms</h2>
          <p className="mb-3 text-sm text-mute">Check each room&apos;s openings, then tap Accept.</p>
          <ul className="space-y-2">
            {p.rooms.map((r) => {
              const on = accepted.includes(r.id);
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line p-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {r.name} <span className="font-normal text-mute">· {r.floor}</span>
                    </p>
                    <p className="text-sm text-mute">
                      {r.openings.map((o) => `${o.mark}${o.status === "installed" ? "" : o.status === "punch" ? " (punch)" : " (not ready)"}`).join(", ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => setAccepted(on ? accepted.filter((x) => x !== r.id) : [...accepted, r.id])}
                    className={`min-h-11 min-w-24 flex-none rounded-xl border px-3 text-sm font-semibold ${on ? "border-emerald-500 bg-emerald-500/15 text-emerald-300 light:text-emerald-800" : "border-field-line text-ink"}`}
                  >
                    {on ? "Accepted ✓" : "Accept"}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <div role="group" aria-label="Sign or dispute" className="flex gap-1.5">
          {(["sign", "dispute"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className={`min-h-11 flex-1 rounded-xl border px-3 text-sm font-semibold ${mode === m ? "border-brand bg-brand text-black" : "border-field-line bg-field text-ink"}`}
            >
              {m === "sign" ? "2. Sign" : "Dispute items instead"}
            </button>
          ))}
        </div>

        {mode === "sign" ? (
          <section className="card space-y-4 p-4 sm:p-5">
            <label className="block">
              <span className="text-sm font-medium text-ink">Your name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="input mt-1" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">Email or mobile (we send you the signed PDF)</span>
              <input value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="email" className="input mt-1" />
            </label>
            <NotesField value={notes} onChange={setNotes} />
            <TermsBox checked={terms} onChange={setTerms} />
            <SignatureField onChange={setSig} />
            {p.blocked > 0 && (
              <p role="alert" className="text-sm font-medium text-red-400 light:text-red-700">
                The installer still has to explain an unchecked checklist item before this can be signed. Ask Division Eight to update the sheet.
              </p>
            )}
            <Blockers list={blockers} />
            <Button
              className="w-full"
              busy={pending}
              disabled={pending || blockers.length > 0}
              onClick={() =>
                start(async () => {
                  setError(null);
                  const r = await gcSign(p.token, { name, contact, notes, termsAccepted: terms, strokes: sig, roomsAccepted: accepted, marks });
                  if (!r.ok) return setError(r.error);
                  setDone({ kind: "signed", text: `${r.number} is signed and locked. The PDF is on its way${contact.includes("@") ? ` to ${contact}` : ""} and to Division Eight's office.` });
                })
              }
            >
              {pending ? "Signing…" : "Sign and lock"}
            </Button>
          </section>
        ) : (
          <section className="card space-y-4 p-4 sm:p-5">
            <p className="text-sm text-mute">List what&apos;s wrong. Those openings go to a punch sheet for Division Eight to fix; you can still sign for the rest.</p>
            <label className="block">
              <span className="text-sm font-medium text-ink">Your name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="input mt-1" />
            </label>
            <fieldset>
              <legend className="text-sm font-medium text-ink">Openings you dispute</legend>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {p.openings.map((o) => {
                  const on = disputed.includes(o.id);
                  return (
                    <button
                      key={o.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setDisputed(on ? disputed.filter((x) => x !== o.id) : [...disputed, o.id])}
                      className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${on ? "border-red-400 bg-red-500/15 text-red-300 light:text-red-700" : "border-field-line bg-field text-ink"}`}
                    >
                      {o.mark} <span className="font-normal">· {o.room}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <label className="block">
              <span className="text-sm font-medium text-ink">What&apos;s wrong</span>
              <textarea value={disputeText} onChange={(e) => setDisputeText(e.target.value)} rows={4} className="input mt-1" />
            </label>
            <Button
              className="w-full"
              busy={pending}
              disabled={pending || !name.trim() || disputeText.trim().length < 10 || !disputed.length}
              onClick={() =>
                start(async () => {
                  setError(null);
                  const r = await gcDispute(p.token, { name, text: disputeText, openingIds: disputed });
                  if (!r.ok) return setError(r.error);
                  setDone({ kind: "disputed", text: `Thanks. Division Eight got your dispute and started punch sheet ${r.punchSheet}. You can open this link again to sign for the rest.` });
                })
              }
            >
              Send dispute
            </Button>
          </section>
        )}
        {error && (
          <p role="alert" className="rounded-2xl border border-red-400/60 px-4 py-3 text-sm font-medium text-red-300 light:text-red-700">
            {error}
          </p>
        )}
      </div>

      <GcPreview model={model} marks={marks} setMarks={setMarks} pen={pen} setPen={setPen} />
    </div>
  );
}

function GcPreview({ model, marks, setMarks, pen, setPen }: { model: PaperModel; marks: Stroke[]; setMarks: (m: Stroke[]) => void; pen: boolean; setPen: (b: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.5);
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setZoom(Math.min(1, el.clientWidth / PAPER_WIDTH)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <section aria-label="The sheet" className="min-w-0 space-y-2.5 xl:sticky xl:top-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-ink">The sheet</h2>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant={pen ? "primary" : "secondary"} aria-pressed={pen} onClick={() => setPen(!pen)}>
            {pen ? "Done drawing" : "Draw on sheet"}
          </Button>
          <Button size="sm" variant="secondary" disabled={!marks.length} onClick={() => setMarks(marks.slice(0, -1))}>
            Undo
          </Button>
          <Button size="sm" variant="secondary" disabled={!marks.length} onClick={() => setMarks([])}>
            Clear my marks
          </Button>
        </div>
      </div>
      {pen && <p className="text-sm text-brand light:text-[#8a4300]">Red pen is on. Circle anything you want to point out; it&apos;s printed on the signed PDF.</p>}
      <div ref={box} className="overflow-hidden rounded-2xl border border-line bg-white">
        <div style={{ zoom }}>
          <SheetPaper model={model} overlay={<PenLayer strokes={[...model.marks, ...marks]} active={pen} onStroke={(s) => setMarks([...marks, s])} />} />
        </div>
      </div>
    </section>
  );
}

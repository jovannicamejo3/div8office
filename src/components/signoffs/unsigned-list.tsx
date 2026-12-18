"use client";

import { useState, useTransition } from "react";
import { sendReminderNow, signingLink } from "@/app/(portal)/sign-offs/actions";
import { Button } from "@/components/button";
import { formatLong, formatShort } from "@/lib/dates";

export type UnsignedItem = {
  id: string;
  number: string;
  templateName: string;
  area: string;
  status: string;
  reason_unsigned: string | null;
  sent_to: { name?: string; email?: string } | null;
  sent_at: string | null;
  deadline_at: string | null;
  locked_at: string | null;
  events: { kind: string; created_at: string; detail: Record<string, unknown> }[];
};

type Shown = "Waiting" | "Opened" | "Disputed" | "Deemed accepted";

export function unsignedStatus(i: Pick<UnsignedItem, "status" | "events">): Shown {
  if (i.status === "deemed_accepted") return "Deemed accepted";
  if (i.events.some((e) => e.kind === "disputed")) return "Disputed";
  if (i.events.some((e) => e.kind === "link_opened" || e.kind === "email_opened")) return "Opened";
  return "Waiting";
}

const EVENT_LABEL: Record<string, string> = {
  created: "Sheet started",
  sent: "Emailed for signature",
  email_opened: "Email opened",
  link_opened: "Signing link opened",
  reminder: "Reminder sent",
  disputed: "Disputed in writing",
  deemed_accepted: "Deemed accepted and locked",
  signed: "Signed and locked",
  pdf_emailed: "PDF emailed to the GC and office",
};

const when = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

function Chip({ s }: { s: Shown }) {
  const cls =
    s === "Disputed"
      ? "ring-red-400/70 text-red-300 light:text-red-700"
      : s === "Deemed accepted"
        ? "ring-white/45 text-ink light:ring-black/40"
        : s === "Opened"
          ? "ring-brand/60 text-[#ffb366] light:text-[#8a4300]"
          : "ring-white/20 text-mute light:ring-black/20";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${cls}`}>{s}</span>;
}

export function UnsignedList({ jobId, items, today }: { jobId: string; items: UnsignedItem[]; today: string }) {
  const [openId, setOpenId] = useState<string | null>(items.find((i) => i.status === "sent")?.id ?? items[0]?.id ?? null);
  const open = items.find((i) => i.id === openId) ?? null;

  if (!items.length) {
    return <p className="card p-5 text-mute">Nothing is waiting. Sheets emailed for signature show up here until they&apos;re signed or deemed accepted.</p>;
  }
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <ul className="card divide-y divide-line" aria-label="Unsigned sheets">
        {items.map((i) => {
          const s = unsignedStatus(i);
          return (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => setOpenId(i.id)}
                aria-current={i.id === openId ? "true" : undefined}
                className={`grid w-full gap-1 p-4 text-left transition-colors duration-150 ${i.id === openId ? "bg-[color-mix(in_srgb,var(--ink)_7%,transparent)]" : "hover:bg-[color-mix(in_srgb,var(--ink)_4%,transparent)]"}`}
              >
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink">
                    {i.number} · {i.templateName}
                  </span>
                  <Chip s={s} />
                </span>
                <span className="text-sm text-mute">{i.area}</span>
                <span className="text-sm text-mute">
                  {i.reason_unsigned ?? "Emailed"} ·{" "}
                  {s === "Deemed accepted" ? `deemed accepted ${i.locked_at ? formatShort(i.locked_at.slice(0, 10)) : ""}` : i.deadline_at ? `deemed accepted after ${formatShort(i.deadline_at)}` : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {open && <Detail key={open.id} jobId={jobId} item={open} today={today} />}
    </div>
  );
}

function Detail({ jobId, item, today }: { jobId: string; item: UnsignedItem; today: string }) {
  const s = unsignedStatus(item);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const waiting = item.status === "sent";
  const dispute = item.events.find((e) => e.kind === "disputed");
  return (
    <section className="card space-y-4 p-4 sm:p-5" aria-label={`${item.number} details`}>
      <div>
        <h2 className="text-lg font-semibold text-ink">
          {item.number} · {item.templateName}
        </h2>
        <p className="text-sm text-mute">{item.area}</p>
      </div>
      <dl className="grid gap-2 text-sm">
        <div className="grid grid-cols-[110px_1fr] gap-2">
          <dt className="text-mute">Sent to</dt>
          <dd className="text-ink">
            {item.sent_to?.name} {item.sent_to?.email ? `(${item.sent_to.email})` : ""}
            {item.sent_at ? ` on ${formatShort(item.sent_at.slice(0, 10))}` : ""}
          </dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2">
          <dt className="text-mute">Reason</dt>
          <dd className="text-ink">{item.reason_unsigned ?? "Not given"}</dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2">
          <dt className="text-mute">Deadline</dt>
          <dd className="text-ink">{item.deadline_at ? formatLong(item.deadline_at) : "None"} (5 business days, weekends and US holidays skipped)</dd>
        </div>
      </dl>

      <div className={`rounded-2xl border-2 px-4 py-3 text-sm ${s === "Disputed" ? "border-red-500/70" : s === "Deemed accepted" ? "border-emerald-500/70" : "border-brand/60"}`}>
        <p className="font-semibold text-ink">{s}</p>
        <p className="mt-1 text-mute">
          {s === "Deemed accepted"
            ? "No signature and no written dispute by the deadline. The sheet is locked and filed in History with the email log."
            : s === "Disputed"
              ? `The GC disputed specific items${typeof dispute?.detail.punchSheet === "string" ? `; they went to punch sheet ${dispute.detail.punchSheet}` : ""}. The rest is still deemed accepted after the deadline unless signed.`
              : item.deadline_at && today > item.deadline_at
                ? "Past the deadline. It locks as Deemed accepted on the next scheduled run."
                : `Automatic reminders go out on business days 2 and 4. If not signed or disputed, it's deemed accepted after ${item.deadline_at ? formatLong(item.deadline_at) : "the deadline"}.`}
        </p>
      </div>

      {waiting ? (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            busy={pending}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await sendReminderNow(item.id);
                setMsg(r.ok ? { ok: true, text: r.note ? `Logged, but the email didn't go out: ${r.note}` : "Reminder sent." } : { ok: false, text: r.error });
              })
            }
          >
            Send reminder now
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await signingLink(item.id);
                if (!r.ok) return setMsg({ ok: false, text: r.error });
                await navigator.clipboard.writeText(r.url).catch(() => {});
                setMsg({ ok: true, text: `Signing link copied: ${r.url}` });
              })
            }
          >
            Copy signing link
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-primary btn-sm" href={`/api/signoffs/pdf/${item.id}`} target="_blank" rel="noreferrer">
            Open PDF
          </a>
          <a className="btn btn-secondary btn-sm" href={`/sign-offs/${jobId}?tab=history`}>
            Go to History
          </a>
        </div>
      )}
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`break-all text-sm ${msg.ok ? "text-ink" : "text-red-400 light:text-red-700"}`}>
          {msg.text}
        </p>
      )}

      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink">Timeline</h3>
        <ol className="space-y-2 border-l border-line pl-4">
          {item.events.map((e, n) => (
            <li key={n} className="text-sm">
              <span className="block text-ink">
                {EVENT_LABEL[e.kind] ?? e.kind}
                {e.kind === "reminder" && e.detail.manual ? " (by hand)" : e.kind === "reminder" ? " (automatic)" : ""}
                {typeof e.detail.notSent === "string" ? ` · not delivered: ${e.detail.notSent}` : ""}
              </span>
              {e.kind === "disputed" && typeof e.detail.text === "string" && <span className="block whitespace-pre-wrap text-mute">“{e.detail.text}”</span>}
              <span className="block text-mute">{when(e.created_at)}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

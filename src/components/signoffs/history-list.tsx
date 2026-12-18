"use client";

import { useMemo, useState, useTransition } from "react";
import { shareSheet, startCorrection } from "@/app/(portal)/sign-offs/actions";
import { Button } from "@/components/button";
import { SIGN_METHOD_LABEL, type SignMethod } from "@/lib/signoffs/model";

export type HistoryItem = {
  id: string;
  number: string;
  templateName: string;
  status: "signed" | "deemed_accepted";
  area: string;
  lockedAt: string;
  signer: string | null;
  method: SignMethod | null;
  punch: number;
  supersedes: string | null;
  search: string;
  shares: { id: string; via: "email" | "text"; to_address: string; note: string | null; created_at: string; sent_at: string | null; send_error: string | null; opened_at: string | null; expires_at: string }[];
};

type Filter = "all" | "signed" | "deemed" | "punch";
const when = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export function HistoryList({ items }: { jobId: string; items: HistoryItem[] }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter(
      (i) =>
        (filter === "all" || (filter === "signed" && i.status === "signed") || (filter === "deemed" && i.status === "deemed_accepted") || (filter === "punch" && i.punch > 0)) &&
        words.every((w) => i.search.includes(w)),
    );
  }, [items, q, filter]);

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="sr-only">Search sheets</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by sheet number, room, floor, mark or signer" className="input" />
      </label>
      <div role="group" aria-label="Filter" className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", "All"],
            ["signed", "Signed"],
            ["deemed", "Deemed accepted"],
            ["punch", "Has punch"],
          ] as [Filter, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => setFilter(k)}
            className={`min-h-11 rounded-xl border px-3.5 text-sm font-semibold transition-colors duration-150 ${filter === k ? "border-brand bg-brand text-black" : "border-field-line bg-field text-ink hover:border-brand/60"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-sm text-mute" role="status">
        {shown.length} of {items.length} locked {items.length === 1 ? "sheet" : "sheets"}
      </p>
      {shown.length === 0 ? (
        <p className="card p-5 text-mute">{items.length ? "No sheet matches." : "No locked sheets yet. Signed and deemed-accepted sheets are filed here."}</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {shown.map((i) => (
            <Record key={i.id} item={i} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Record({ item }: { item: HistoryItem }) {
  const [share, setShare] = useState<null | "email" | "text">(null);
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const run = (via: "email" | "text" | "link") =>
    start(async () => {
      setMsg(null);
      const r = await shareSheet(item.id, { via, to, note });
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      if (via === "link") {
        await navigator.clipboard.writeText(r.url).catch(() => {});
        return setMsg({ ok: true, text: `View-only link copied (expires in 30 days): ${r.url}` });
      }
      setMsg({ ok: true, text: r.note ? `Logged, but it didn't go out: ${r.note}` : `Shared by ${via}.` });
      setShare(null);
      setTo("");
      setNote("");
    });

  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-ink">
            {item.number} · {item.templateName}
          </p>
          <p className="text-sm text-mute">{item.area}</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-ink ring-1 ring-line ring-inset">
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          {item.status === "signed" ? "Signed" : "Deemed accepted"}
        </span>
      </div>
      <p className="text-sm text-ink">
        {item.status === "signed" ? `Signed by ${item.signer ?? "?"}${item.method ? `, ${SIGN_METHOD_LABEL[item.method].toLowerCase()}` : ""}` : "No signature or written dispute in 5 business days"} · {when(item.lockedAt)}
        {item.punch > 0 && <span className="text-[#ffb366] light:text-[#8a4300]"> · {item.punch} punch</span>}
      </p>
      <div className="flex flex-wrap gap-2">
        <a className="btn btn-primary btn-sm" href={`/api/signoffs/pdf/${item.id}`} target="_blank" rel="noreferrer">
          Open PDF
        </a>
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => run("link")}>
          Copy view-only link
        </Button>
        <Button size="sm" variant="secondary" aria-expanded={share !== null} onClick={() => setShare(share ? null : "email")}>
          Share
        </Button>
        <form action={startCorrection.bind(null, item.id)}>
          <Button size="sm" variant="ghost" type="submit">
            Start a corrected sheet
          </Button>
        </form>
      </div>
      {share && (
        <div className="space-y-3 rounded-2xl border border-line p-3">
          <div role="group" aria-label="Share by" className="flex gap-1.5">
            {(["email", "text"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={share === v}
                onClick={() => setShare(v)}
                className={`min-h-11 rounded-xl border px-3.5 text-sm font-semibold ${share === v ? "border-brand bg-brand text-black" : "border-field-line bg-field text-ink"}`}
              >
                {v === "email" ? "Email" : "Text"}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="text-sm font-medium text-ink">{share === "email" ? "Email address" : "Mobile number"}</span>
            <input value={to} onChange={(e) => setTo(e.target.value)} type={share === "email" ? "email" : "tel"} className="input mt-1" />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink">Note (optional)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="input mt-1" />
          </label>
          <p className="text-sm text-mute">{share === "email" ? "Sends the PDF plus a view-only link that expires in 30 days." : "Sends a view-only link that expires in 30 days. Texting works once Twilio A2P 10DLC is approved."}</p>
          <Button size="sm" busy={pending} disabled={pending || !to.trim()} onClick={() => run(share)}>
            Send
          </Button>
        </div>
      )}
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`break-all text-sm ${msg.ok ? "text-ink" : "text-red-400 light:text-red-700"}`}>
          {msg.text}
        </p>
      )}
      {item.shares.length > 0 && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer content-center text-mute">Share log ({item.shares.length})</summary>
          <ul className="mt-1 space-y-1.5">
            {item.shares.map((s) => (
              <li key={s.id} className="text-mute">
                <span className="text-ink">{s.to_address}</span> · {s.via} · {when(s.created_at)} · {s.send_error ? `not sent: ${s.send_error}` : s.sent_at ? "sent" : "pending"}
                {s.opened_at ? ` · opened ${when(s.opened_at)}` : " · not opened yet"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

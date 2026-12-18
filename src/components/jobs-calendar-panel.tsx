"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  formatMonth,
  formatShort,
  formatWeekday,
  onDay,
  startOfMonth,
  startOfWeek,
  toDate,
} from "@/lib/dates";
import { ACTIVE_STATUSES, type Job } from "@/lib/types";
import { Segmented } from "./segmented";
import { StatusChip } from "./status-chip";

type Tab = "calendar" | "jobs";
type Span = "week" | "month";

/**
 * Home screen panel: a Calendar (week or month) of scheduled jobs, or a list
 * of active jobs. Today is highlighted in orange. Every job links to its page.
 */
export function JobsCalendarPanel({
  jobs,
  scheduleReady,
  today,
  initialTab = "calendar",
}: {
  jobs: Job[];
  scheduleReady: boolean;
  today: string;
  initialTab?: Tab;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [span, setSpan] = useState<Span>("week");
  const [anchor, setAnchor] = useState(today);

  const scheduled = useMemo(() => jobs.filter((j) => j.start_date && j.status !== "lost"), [jobs]);

  const move = (dir: -1 | 1) => setAnchor((a) => (span === "week" ? addDays(a, 7 * dir) : addMonths(a, dir)));
  const title =
    span === "week"
      ? `${formatShort(startOfWeek(anchor))} – ${formatShort(addDays(startOfWeek(anchor), 6))}`
      : formatMonth(anchor);

  return (
    <section aria-label="Jobs and calendar" className="card p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Show"
          value={tab}
          onChange={setTab}
          options={[
            { value: "calendar", label: "Calendar" },
            { value: "jobs", label: "Jobs" },
          ]}
        />
        {tab === "calendar" && (
          <Segmented
            label="Calendar range"
            size="sm"
            value={span}
            onChange={setSpan}
            options={[
              { value: "week", label: "Week" },
              { value: "month", label: "Month" },
            ]}
          />
        )}
      </div>

      {tab === "calendar" ? (
        <>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink" aria-live="polite">
              {title}
            </h2>
            <div className="flex items-center gap-1">
              <NavButton label={span === "week" ? "Previous week" : "Previous month"} onClick={() => move(-1)} dir="prev" />
              <button
                type="button"
                onClick={() => setAnchor(today)}
                className="h-9 rounded-xl px-3 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
              >
                Today
              </button>
              <NavButton label={span === "week" ? "Next week" : "Next month"} onClick={() => move(1)} dir="next" />
            </div>
          </div>
          {!scheduleReady ? (
            <EmptyNote title="Scheduling is coming soon">
              The calendar fills in once jobs have start and end dates. That needs a small database update that
              hasn&apos;t been applied yet.
            </EmptyNote>
          ) : span === "week" ? (
            <WeekView start={startOfWeek(anchor)} today={today} jobs={scheduled} />
          ) : (
            <MonthView
              month={startOfMonth(anchor)}
              today={today}
              jobs={scheduled}
              onPickDay={(day) => {
                setAnchor(day);
                setSpan("week");
              }}
            />
          )}
          {scheduleReady && scheduled.length === 0 && (
            <p className="mt-3 text-sm text-mute">
              No jobs have dates yet. Add a start date to a job to see it here.
            </p>
          )}
        </>
      ) : (
        <JobsList jobs={jobs} today={today} />
      )}
    </section>
  );
}

function NavButton({ label, onClick, dir }: { label: string; onClick: () => void; dir: "prev" | "next" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid size-9 place-items-center rounded-xl text-ink transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={dir === "prev" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
      </svg>
    </button>
  );
}

// Narrow desktop week columns: names wrap; address and crew get two lines at most.
const wrapAtXl = "xl:overflow-visible xl:whitespace-normal xl:break-words";
const clampAtXl = "xl:whitespace-normal xl:break-words xl:line-clamp-2";

function JobBlock({ job, compact }: { job: Job; compact?: boolean }) {
  return (
    <Link
      href={`/jobs/${job.id}`}
      title={[job.name, job.address, job.crew && `Crew: ${job.crew}`].filter(Boolean).join(" · ")}
      className="block min-w-0 overflow-hidden rounded-xl border-l-[3px] border-brand bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] px-2.5 py-2 transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--color-brand)_16%,transparent)] focus-visible:outline-2 focus-visible:outline-brand"
    >
      {/* One line each in the wide day list; wrapped in the narrow desktop week columns. */}
      <span className={`block truncate text-[13px] font-semibold text-ink ${compact ? "" : wrapAtXl}`}>{job.name}</span>
      {!compact && job.address && <span className={`block truncate text-xs text-mute ${clampAtXl}`}>{job.address}</span>}
      {!compact && job.crew && <span className={`block truncate text-xs text-mute ${clampAtXl}`}>Crew: {job.crew}</span>}
    </Link>
  );
}

function WeekView({ start, today, jobs }: { start: string; today: string; jobs: Job[] }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <ol className="grid gap-2 xl:grid-cols-7">
      {days.map((day) => {
        const isToday = day === today;
        const onSite = jobs.filter((j) => onDay(day, j.start_date, j.end_date));
        return (
          <li
            key={day}
            aria-current={isToday ? "date" : undefined}
            className={`flex min-h-[64px] min-w-0 gap-2 rounded-2xl border p-2 max-xl:items-start xl:min-h-[180px] xl:flex-col ${
              isToday ? "border-brand bg-brand/[0.07]" : "border-line"
            }`}
          >
            <div className="flex w-12 flex-none flex-col items-center xl:w-auto xl:flex-row xl:justify-between">
              <span className={`text-xs font-semibold uppercase ${isToday ? "text-brand light:text-[#a34f00]" : "text-mute"}`}>{formatWeekday(day)}</span>
              <span
                className={`grid size-8 place-items-center rounded-full text-sm font-semibold ${
                  isToday ? "bg-brand text-black" : "text-ink"
                }`}
              >
                {toDate(day).getUTCDate()}
              </span>
            </div>
            <div className="grid min-w-0 flex-1 content-start gap-1.5">
              {onSite.map((j) => (
                <JobBlock key={j.id} job={j} />
              ))}
              {onSite.length === 0 && <span className="self-center text-xs text-mute xl:hidden">Nothing scheduled</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function MonthView({ month, today, jobs, onPickDay }: { month: string; today: string; jobs: Job[]; onPickDay: (day: string) => void }) {
  const first = startOfWeek(month);
  const monthKey = month.slice(0, 7);
  // Enough whole weeks to cover the month (5 or 6).
  const last = addDays(addMonths(month, 1), -1);
  const spanDays = Math.round((toDate(last).getTime() - toDate(first).getTime()) / 86_400_000) + 1;
  const weeks = Math.ceil(spanDays / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i));
  return (
    <div>
      <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-mute uppercase">
        {days.slice(0, 7).map((d) => (
          <span key={d}>{formatWeekday(d)}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const inMonth = day.slice(0, 7) === monthKey;
          const isToday = day === today;
          const onSite = jobs.filter((j) => onDay(day, j.start_date, j.end_date));
          return (
            <li
              key={day}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${formatShort(day)}: ${onSite.length ? onSite.map((j) => j.name).join(", ") : "nothing scheduled"}`}
              className={`min-h-[56px] min-w-0 rounded-xl border p-1 sm:min-h-[92px] ${isToday ? "border-brand bg-brand/[0.07]" : "border-line"} ${
                inMonth ? "" : "opacity-45"
              }`}
            >
              <span
                className={`mb-1 grid size-6 place-items-center rounded-full text-xs font-semibold ${isToday ? "bg-brand text-black" : "text-ink"}`}
              >
                {toDate(day).getUTCDate()}
              </span>
              {/* Phones: a count; wider screens: the jobs themselves. */}
              {onSite.length > 0 && (
                <button
                  type="button"
                  onClick={() => onPickDay(day)}
                  aria-label={`${onSite.length} ${onSite.length === 1 ? "job" : "jobs"} on ${formatShort(day)}: show that week`}
                  className="block w-full rounded-md bg-brand/20 py-0.5 text-center text-[11px] font-semibold text-ink sm:hidden"
                >
                  {onSite.length}
                </button>
              )}
              <div className="hidden gap-1 sm:grid">
                {onSite.slice(0, 2).map((j) => (
                  <JobBlock key={j.id} job={j} compact />
                ))}
                {onSite.length > 2 && <span className="px-1 text-[11px] text-mute">+{onSite.length - 2} more</span>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function nextDateLabel(job: Job, today: string) {
  if (!job.start_date) return "Not scheduled";
  const end = job.end_date ?? job.start_date;
  if (job.start_date > today) return `Starts ${formatShort(job.start_date)}`;
  if (end >= today) return job.start_date === end || end === today ? "On site today" : `On site through ${formatShort(end)}`;
  return `Last on site ${formatShort(end)}`;
}

function JobsList({ jobs, today }: { jobs: Job[]; today: string }) {
  const active = jobs
    .filter((j) => ACTIVE_STATUSES.includes(j.status))
    .sort((a, b) => {
      // Upcoming and on-site jobs first, by date; unscheduled last.
      // Plain string comparison: ISO dates sort correctly and "~" sorts after digits.
      const key = (j: Job) => (j.start_date ? ((j.end_date ?? j.start_date) >= today ? j.start_date : `~${j.start_date}`) : "~~");
      const ka = key(a);
      const kb = key(b);
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
  if (active.length === 0) {
    return <EmptyNote title="No active jobs">Jobs you add show up here until they&apos;re complete.</EmptyNote>;
  }
  return (
    <ul className="divide-y divide-line">
      {active.map((job) => (
        <li key={job.id}>
          <Link
            href={`/jobs/${job.id}`}
            className="-mx-2 flex items-start justify-between gap-3 rounded-xl px-2 py-3 transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] focus-visible:outline-2 focus-visible:outline-brand"
          >
            <span className="min-w-0">
              <span className="block truncate font-semibold text-ink">{job.name}</span>
              {job.address && <span className="block truncate text-sm text-mute">{job.address}</span>}
              <span className="block text-sm text-mute">{nextDateLabel(job, today)}</span>
            </span>
            <StatusChip status={job.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function EmptyNote({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-4 py-6 text-center">
      <p className="font-semibold text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-[46ch] text-sm text-mute">{children}</p>
    </div>
  );
}

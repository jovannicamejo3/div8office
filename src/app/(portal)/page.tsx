import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ButtonLink } from "@/components/button";
import { ToolGlyph } from "@/components/icons";
import { EmptyNote, JobsCalendarPanel } from "@/components/jobs-calendar-panel";
import { requireSession } from "@/lib/auth/session";
import { getJobs, getNewLeadCount } from "@/lib/data";
import { formatLong, todayISO } from "@/lib/dates";
import type { ToolIcon } from "@/lib/tools";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <div className="space-y-8">
      <Suspense fallback={<GreetingSkeleton />}>
        <Greeting />
      </Suspense>

      {/* Phones: Jobs first, then the side column. iPad and up: 40 / 60 columns. */}
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="md:order-2">
          <Suspense fallback={<PanelSkeleton />}>
            <JobsPanel />
          </Suspense>
        </div>
        <div className="space-y-5 md:order-1">
          <Suspense fallback={<PanelSkeleton short />}>
            <NeedsAttention />
          </Suspense>
          <QuickActions />
        </div>
      </div>

      <RecentActivity />
      <RecentPhotos />
    </div>
  );
}

async function Greeting() {
  const { name } = await requireSession();
  const today = todayISO();
  return (
    <header>
      <h1 className="font-display text-[clamp(28px,6vw,44px)] leading-tight text-ink">Hello, {name.split(" ")[0]}</h1>
      <p className="mt-1 text-mute">
        <time dateTime={today}>{formatLong(today)}</time>
      </p>
    </header>
  );
}

async function JobsPanel() {
  const { jobs, scheduleReady } = await getJobs();
  return <JobsCalendarPanel jobs={jobs} scheduleReady={scheduleReady} today={todayISO()} />;
}

// ---------- Needs attention ----------

type AttentionItem = { label: string; href: string; icon: ToolIcon; count: number | null };

async function NeedsAttention() {
  const newLeads = await getNewLeadCount();
  // Sign-offs and punch lists have no data yet: they show "Coming soon", never a made-up number.
  const items: AttentionItem[] = [
    { label: "Sign-offs not yet signed", href: "/sign-offs", icon: "sign", count: null },
    { label: "Punch list items due", href: "/punch-lists", icon: "list", count: null },
    { label: "New leads not contacted", href: "/leads", icon: "user", count: newLeads },
  ];
  const live = items.filter((i) => i.count !== null);
  const allClear = live.every((i) => i.count === 0);

  return (
    <Panel title="Needs attention">
      {allClear && (
        <p className="mb-2 flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm text-ink">
          <span aria-hidden="true" className="font-bold text-brand light:text-[#a34f00]">✓</span> All clear. Nothing is waiting on anyone right now.
        </p>
      )}
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="-mx-2 flex min-h-[52px] items-center gap-3 rounded-xl px-2 transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] focus-visible:outline-2 focus-visible:outline-brand [&_svg]:size-5 [&_svg]:fill-none [&_svg]:stroke-brand [&_svg]:stroke-[1.8]"
            >
              {item.count === null ? (
                <span className="w-12 flex-none text-center text-[11px] font-semibold text-mute uppercase">Soon</span>
              ) : (
                <span
                  className={`grid h-8 w-12 flex-none place-items-center rounded-lg text-sm font-bold ${
                    item.count > 0 ? "bg-brand text-black" : "bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] text-ink"
                  }`}
                >
                  {item.count}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-ink">{item.label}</span>
                {item.count === null && <span className="block text-xs text-mute">Coming soon</span>}
              </span>
              <Chevron />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// ---------- Quick actions ----------

function QuickActions() {
  const actions: { label: string; href: string; icon: ToolIcon; primary?: boolean }[] = [
    { label: "New daily log", href: "/daily-logs", icon: "log", primary: true },
    { label: "Request sign-off", href: "/sign-offs", icon: "sign" },
    { label: "Add lead", href: "/leads", icon: "user" },
    { label: "Upload photos", href: "/job-photos", icon: "cam" },
  ];
  return (
    <Panel title="Quick actions">
      <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
        {actions.map((a) => (
          <ButtonLink
            key={a.href}
            href={a.href}
            variant={a.primary ? "primary" : "secondary"}
            className="justify-start [&>svg:first-child]:fill-none [&>svg:first-child]:stroke-current [&>svg:first-child]:stroke-[1.8]"
            icon={<ToolGlyph icon={a.icon} />}
          >
            {a.label}
          </ButtonLink>
        ))}
      </div>
    </Panel>
  );
}

// ---------- Below the fold ----------

function RecentActivity() {
  return (
    <Panel title="Recent activity" as="section">
      <EmptyNote title="Coming soon">
        Sign-offs, daily logs and photo uploads from every job will show up here, newest first, with who did it and
        when, once those tools are built.
      </EmptyNote>
    </Panel>
  );
}

function RecentPhotos() {
  return (
    <Panel title="Recent job photos" as="section">
      <EmptyNote title="Coming soon">
        Photos uploaded from job sites will appear here as a scrolling strip, each linking to its job.
      </EmptyNote>
    </Panel>
  );
}

// ---------- Pieces ----------

function Panel({ title, children, as: As = "div" }: { title: string; children: ReactNode; as?: "div" | "section" }) {
  return (
    <As className="card p-4 sm:p-5" aria-label={As === "section" ? title : undefined}>
      <h2 className="mb-3 text-[15px] font-semibold text-ink">{title}</h2>
      {children}
    </As>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" className="!size-4 flex-none !stroke-mute" fill="none" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function GreetingSkeleton() {
  return (
    <div aria-busy="true">
      <div className="h-10 w-56 animate-pulse rounded-lg bg-[color-mix(in_srgb,var(--ink)_10%,transparent)]" />
      <div className="mt-2 h-4 w-40 animate-pulse rounded bg-[color-mix(in_srgb,var(--ink)_7%,transparent)]" />
    </div>
  );
}

function PanelSkeleton({ short }: { short?: boolean }) {
  return <div aria-busy="true" className={`card animate-pulse ${short ? "h-56" : "h-96"}`} />;
}

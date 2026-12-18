import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JobsCalendarPanel } from "@/components/jobs-calendar-panel";
import { StatusChip } from "@/components/status-chip";
import { getCompanies, getJobs } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { AddJobForm } from "./add-job-form";

export const metadata: Metadata = { title: "Jobs / Calendar" };

export default function JobsPage() {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-[clamp(28px,7vw,40px)] leading-tight text-ink">Jobs / Calendar</h1>
      <Suspense fallback={<JobsSkeleton />}>
        <JobsSection />
      </Suspense>
    </div>
  );
}

async function JobsSection() {
  const [{ jobs, scheduleReady }, companies] = await Promise.all([getJobs(), getCompanies()]);
  const gcNames = companies.filter((c) => c.type === "gc").map((c) => c.name);

  return (
    <div className="space-y-6">
      <AddJobForm gcNames={gcNames} scheduleReady={scheduleReady} />
      <JobsCalendarPanel jobs={jobs} scheduleReady={scheduleReady} today={todayISO()} initialTab="jobs" />
      <section aria-labelledby="all-jobs" className="space-y-3">
        <h2 id="all-jobs" className="text-[15px] font-semibold text-ink">
          All jobs, including complete and lost
        </h2>
        {jobs.length === 0 ? (
          <p className="card p-6 text-center text-mute">No jobs yet. Add your first one above.</p>
        ) : (
          <ul className="card divide-y divide-line">
            {jobs.map((job) => (
              <li key={job.id}>
                <Link
                  href={`/jobs/${job.id}`}
                  className="flex items-start justify-between gap-3 p-4 transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_5%,transparent)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink">{job.name}</span>
                    {job.address && <span className="block truncate text-sm text-mute">{job.address}</span>}
                    <span className="block text-sm text-mute">{job.gc ? `GC: ${job.gc.name}` : "No GC set"}</span>
                  </span>
                  <StatusChip status={job.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function JobsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="h-12 w-28 animate-pulse bg-[color-mix(in_srgb,var(--ink)_10%,transparent)]" />
      <div className="card h-72 animate-pulse" />
    </div>
  );
}

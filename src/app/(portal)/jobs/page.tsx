import type { Metadata } from "next";
import { Suspense } from "react";
import { getCompanies, getJobs } from "@/lib/data";
import { JOB_STATUS_LABELS, type JobStatus } from "@/lib/types";
import { AddJobForm } from "./add-job-form";

export const metadata: Metadata = { title: "Jobs" };

export default function JobsPage() {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-[clamp(28px,7vw,40px)] leading-tight text-ink">Jobs</h1>
      <Suspense fallback={<JobsSkeleton />}>
        <JobsSection />
      </Suspense>
    </div>
  );
}

async function JobsSection() {
  const [jobs, companies] = await Promise.all([getJobs(), getCompanies()]);
  const gcNames = companies.filter((c) => c.type === "gc").map((c) => c.name);

  return (
    <div className="space-y-6">
      <AddJobForm gcNames={gcNames} />
      {jobs.length === 0 ? (
        <p className="card p-6 text-center text-mute">No jobs yet. Add your first one above.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {jobs.map((job) => (
            <li key={job.id} className="flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{job.name}</p>
                {job.address && <p className="truncate text-sm text-mute">{job.address}</p>}
                <p className="text-sm text-mute">{job.gc ? `GC: ${job.gc.name}` : "No GC set"}</p>
              </div>
              <StatusBadge status={job.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const STATUS_STYLES: Record<JobStatus, string> = {
  bidding: "bg-amber-400/15 text-amber-200 ring-amber-300/40 light:bg-amber-50 light:text-amber-900 light:ring-amber-300",
  awarded: "bg-sky-400/15 text-sky-200 ring-sky-300/40 light:bg-sky-50 light:text-sky-900 light:ring-sky-300",
  in_progress: "bg-brand/15 text-orange-200 ring-brand/50 light:bg-orange-50 light:text-orange-900 light:ring-orange-300",
  punch_list: "bg-violet-400/15 text-violet-200 ring-violet-300/40 light:bg-violet-50 light:text-violet-900 light:ring-violet-300",
  complete: "bg-emerald-400/15 text-emerald-200 ring-emerald-300/40 light:bg-emerald-50 light:text-emerald-900 light:ring-emerald-300",
  on_hold: "bg-white/10 text-neutral-200 ring-white/25 light:bg-white/5 light:bg-neutral-100 light:text-neutral-800 light:ring-neutral-300",
  lost: "bg-red-400/15 text-red-200 ring-red-300/40 light:bg-red-50 light:text-red-900 light:ring-red-300",
};

function StatusBadge({ status }: { status: JobStatus }) {
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${STATUS_STYLES[status]}`}>
      {JOB_STATUS_LABELS[status]}
    </span>
  );
}

function JobsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="h-10 w-28 animate-pulse rounded-lg bg-white/10 light:bg-neutral-200" />
      <div className="card divide-y divide-line">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2 p-4">
            <div className="h-4 w-1/2 animate-pulse rounded bg-white/10 light:bg-neutral-200" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-white/5 light:bg-neutral-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

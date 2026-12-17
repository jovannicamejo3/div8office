import type { Metadata } from "next";
import { Suspense } from "react";
import { getCompanies, getJobs } from "@/lib/data";
import { JOB_STATUS_LABELS, type JobStatus } from "@/lib/types";
import { AddJobForm } from "./add-job-form";

export const metadata: Metadata = { title: "Jobs" };

export default function JobsPage() {
  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-bold">Jobs</h1>
      <Suspense fallback={<JobsSkeleton />}>
        <JobsSection />
      </Suspense>
    </main>
  );
}

async function JobsSection() {
  const [jobs, companies] = await Promise.all([getJobs(), getCompanies()]);
  const gcNames = companies.filter((c) => c.type === "gc").map((c) => c.name);

  return (
    <div className="space-y-6">
      <AddJobForm gcNames={gcNames} />
      {jobs.length === 0 ? (
        <p className="card p-6 text-center text-ink">No jobs yet. Add your first one above.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {jobs.map((job) => (
            <li key={job.id} className="flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold text-black">{job.name}</p>
                {job.address && <p className="truncate text-sm text-ink">{job.address}</p>}
                <p className="text-sm text-ink">{job.gc ? `GC: ${job.gc.name}` : "No GC set"}</p>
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
  bidding: "bg-brand-soft text-[#a35300] ring-brand/40",
  awarded: "bg-sky-50 text-sky-800 ring-sky-200",
  in_progress: "bg-blue-50 text-blue-800 ring-blue-200",
  punch_list: "bg-violet-50 text-violet-800 ring-violet-200",
  complete: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  on_hold: "bg-neutral-100 text-neutral-700 ring-neutral-200",
  lost: "bg-red-50 text-red-700 ring-red-200",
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
      <div className="h-10 w-28 animate-pulse rounded-lg bg-neutral-200" />
      <div className="card divide-y divide-line">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2 p-4">
            <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-200" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-neutral-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ButtonLink } from "@/components/button";
import { StatusChip } from "@/components/status-chip";
import { getJob } from "@/lib/data";
import { formatLong } from "@/lib/dates";

export const metadata: Metadata = { title: "Job" };

export default function JobPage({ params }: PageProps<"/jobs/[id]">) {
  return (
    <Suspense fallback={<div className="card h-64 animate-pulse" aria-busy="true" />}>
      <JobDetail params={params} />
    </Suspense>
  );
}

async function JobDetail({ params }: { params: PageProps<"/jobs/[id]">["params"] }) {
  const { id } = await params;
  const { job, scheduleReady } = await getJob(id);
  if (!job) notFound();

  const rows: [string, string][] = [
    ["Address", job.address ?? "Not set"],
    ["General contractor", job.gc?.name ?? "Not set"],
  ];
  if (scheduleReady) {
    rows.push(
      ["Start", job.start_date ? formatLong(job.start_date) : "Not scheduled"],
      ["End", job.end_date ? formatLong(job.end_date) : job.start_date ? "Same day" : "Not scheduled"],
      ["Crew", job.crew ?? "Not set"],
    );
  }

  return (
    <div className="space-y-6">
      <ButtonLink href="/jobs" variant="ghost" size="sm" className="-ml-3">
        ← Jobs / Calendar
      </ButtonLink>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-[clamp(26px,6vw,40px)] leading-tight text-ink">{job.name}</h1>
        <StatusChip status={job.status} />
      </div>
      <dl className="card divide-y divide-line">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 p-4 sm:grid-cols-[200px_1fr]">
            <dt className="text-sm text-mute">{k}</dt>
            <dd className="font-medium text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      {job.notes && (
        <section className="card p-4">
          <h2 className="mb-2 text-[15px] font-semibold text-ink">Notes</h2>
          <p className="whitespace-pre-wrap text-ink">{job.notes}</p>
        </section>
      )}
      <p className="text-sm text-mute">Editing jobs, sign-offs, logs and photos for this job are coming in later updates.</p>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { listSignoffJobs } from "@/lib/signoffs/data";

export const metadata: Metadata = { title: "Sign-offs" };

export default function SignOffsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[clamp(26px,6vw,40px)] leading-tight text-ink">Sign-offs</h1>
        <p className="mt-1 text-mute">Pick a job to build, send or look up sign-off sheets.</p>
      </div>
      <Suspense fallback={<div className="card h-40 animate-pulse" aria-busy="true" />}>
        <JobList />
      </Suspense>
    </div>
  );
}

async function JobList() {
  await requireSession();
  const jobs = await listSignoffJobs();
  if (!jobs.length) {
    return (
      <p className="card p-5 text-mute">
        No job has its openings set up yet. Import a job setup CSV (Building, Floor, Room, Opening) from a job&apos;s sign-offs page, or run the seed script for 551 Bay Point Rd.
      </p>
    );
  }
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {jobs.map((j) => (
        <li key={j.id}>
          <Link href={`/sign-offs/${j.id}`} className="card block min-h-16 p-4 transition-colors duration-150 hover:border-brand/60">
            <span className="block font-semibold text-ink">{j.name}</span>
            <span className="block text-sm text-mute">
              {j.address ?? "No address"} · {j.openings} openings
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

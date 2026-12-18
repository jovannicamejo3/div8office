import { JOB_STATUS_LABELS, type JobStatus } from "@/lib/types";

const STATUS_STYLES: Record<JobStatus, string> = {
  bidding: "bg-amber-400/15 text-amber-200 ring-amber-300/40 light:bg-amber-50 light:text-amber-900 light:ring-amber-300",
  awarded: "bg-sky-400/15 text-sky-200 ring-sky-300/40 light:bg-sky-50 light:text-sky-900 light:ring-sky-300",
  in_progress: "bg-brand/15 text-orange-200 ring-brand/50 light:bg-orange-50 light:text-orange-900 light:ring-orange-300",
  punch_list: "bg-violet-400/15 text-violet-200 ring-violet-300/40 light:bg-violet-50 light:text-violet-900 light:ring-violet-300",
  complete: "bg-emerald-400/15 text-emerald-200 ring-emerald-300/40 light:bg-emerald-50 light:text-emerald-900 light:ring-emerald-300",
  on_hold: "bg-white/10 text-neutral-200 ring-white/25 light:bg-neutral-100 light:text-neutral-800 light:ring-neutral-300",
  lost: "bg-red-400/15 text-red-200 ring-red-300/40 light:bg-red-50 light:text-red-900 light:ring-red-300",
};

export function StatusChip({ status }: { status: JobStatus }) {
  return (
    <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${STATUS_STYLES[status]}`}>
      {JOB_STATUS_LABELS[status]}
    </span>
  );
}

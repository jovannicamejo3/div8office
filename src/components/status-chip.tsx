import { JOB_STATUS_LABELS, type JobStatus } from "@/lib/types";

// Neutral chips; orange (the only accent) marks jobs that are actively on site.
const STATUS_STYLES: Record<JobStatus, string> = {
  bidding: "bg-white/[0.06] text-[#d4d4d4] ring-white/20 light:bg-black/[0.04] light:text-[#333] light:ring-black/20",
  awarded: "bg-white/[0.10] text-white ring-white/45 light:bg-black/[0.06] light:text-black light:ring-black/40",
  in_progress: "bg-brand/[0.16] text-[#ffb366] ring-brand/60 light:bg-[#fff3e6] light:text-[#8a4300] light:ring-[#ff8200]/60",
  punch_list: "bg-transparent text-[#ffb366] ring-brand/45 light:text-[#8a4300] light:ring-[#ff8200]/50",
  complete: "bg-transparent text-[#9a9a9a] ring-white/15 light:text-[#555] light:ring-black/15",
  on_hold: "bg-transparent text-[#9a9a9a] ring-white/15 light:text-[#555] light:ring-black/20",
  lost: "bg-transparent text-[#9a9a9a] line-through ring-white/10 light:text-[#555] light:ring-black/15",
};

export function StatusChip({ status }: { status: JobStatus }) {
  return (
    <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${STATUS_STYLES[status]}`}>
      {status === "complete" && <span aria-hidden="true" className="mr-1">✓</span>}
      {JOB_STATUS_LABELS[status]}
    </span>
  );
}

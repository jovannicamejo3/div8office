export const JOB_STATUSES = [
  "bidding",
  "awarded",
  "in_progress",
  "punch_list",
  "complete",
  "on_hold",
  "lost",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  bidding: "Bidding",
  awarded: "Awarded",
  in_progress: "In progress",
  punch_list: "Punch list",
  complete: "Complete",
  on_hold: "On hold",
  lost: "Lost",
};

export type Company = {
  id: string;
  name: string;
  type: "gc" | "owner" | "architect" | "supplier" | "other";
};

export type Job = {
  id: string;
  name: string;
  address: string | null;
  status: JobStatus;
  created_at: string;
  gc: { id: string; name: string } | null;
};

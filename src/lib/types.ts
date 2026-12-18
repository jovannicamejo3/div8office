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
  /** YYYY-MM-DD, or null. Null when the schedule migration isn't applied. */
  start_date: string | null;
  end_date: string | null;
  crew: string | null;
  notes?: string | null;
};

/** Jobs still in play (shown in the home Jobs list). */
export const ACTIVE_STATUSES: JobStatus[] = ["bidding", "awarded", "in_progress", "punch_list", "on_hold"];

export type JobsResult = {
  jobs: Job[];
  /** False until supabase/migrations/*_job_schedule.sql is applied to the database. */
  scheduleReady: boolean;
};

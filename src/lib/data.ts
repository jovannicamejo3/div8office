import "server-only";
import { requireSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Company, Job, JobsResult } from "@/lib/types";

const BASE_COLUMNS = "id, name, address, status, notes, created_at, gc:companies(id, name)";
const SCHEDULE_COLUMNS = "start_date, end_date, crew";

/** Postgres "undefined column" (42703) or PostgREST's version of it. */
function isMissingColumn(error: { code?: string; message?: string } | null) {
  return !!error && (error.code === "42703" || error.code === "PGRST204" || /column .* does not exist/i.test(error.message ?? ""));
}

function withEmptySchedule(rows: unknown[]): Job[] {
  return (rows as Job[]).map((j) => ({ ...j, start_date: null, end_date: null, crew: null }));
}

/**
 * All jobs, newest first. Works before and after the job_schedule migration:
 * without it, dates and crew come back empty and scheduleReady is false.
 */
export async function getJobs(): Promise<JobsResult> {
  await requireSession();
  const db = supabaseAdmin();
  const full = await db
    .from("jobs")
    .select(`${BASE_COLUMNS}, ${SCHEDULE_COLUMNS}`)
    .order("created_at", { ascending: false });
  if (!full.error) return { jobs: (full.data ?? []) as unknown as Job[], scheduleReady: true };
  if (!isMissingColumn(full.error)) throw new Error(full.error.message);

  const basic = await db.from("jobs").select(BASE_COLUMNS).order("created_at", { ascending: false });
  if (basic.error) throw new Error(basic.error.message);
  return { jobs: withEmptySchedule(basic.data ?? []), scheduleReady: false };
}

export async function getJob(id: string): Promise<{ job: Job | null; scheduleReady: boolean }> {
  await requireSession();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { job: null, scheduleReady: true };
  const db = supabaseAdmin();
  const full = await db.from("jobs").select(`${BASE_COLUMNS}, ${SCHEDULE_COLUMNS}`).eq("id", id).maybeSingle();
  if (!full.error) return { job: full.data as unknown as Job | null, scheduleReady: true };
  if (!isMissingColumn(full.error)) throw new Error(full.error.message);
  const basic = await db.from("jobs").select(BASE_COLUMNS).eq("id", id).maybeSingle();
  if (basic.error) throw new Error(basic.error.message);
  return { job: basic.data ? withEmptySchedule([basic.data])[0] : null, scheduleReady: false };
}

export async function getCompanies(): Promise<Company[]> {
  await requireSession();
  const { data, error } = await supabaseAdmin().from("companies").select("id, name, type").order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** Leads that came in and nobody has contacted yet (status "new"). */
export async function getNewLeadCount(): Promise<number> {
  await requireSession();
  const { count, error } = await supabaseAdmin()
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("status", "new");
  if (error) throw new Error(error.message);
  return count ?? 0;
}

import "server-only";
import { requireSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Company, Job } from "@/lib/types";

export async function getJobs(): Promise<Job[]> {
  await requireSession();
  const supabase = supabaseAdmin();
  const { data, error } = await supabase
    .from("jobs")
    .select("id, name, address, status, created_at, gc:companies(id, name)")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Job[];
}

export async function getCompanies(): Promise<Company[]> {
  await requireSession();
  const supabase = supabaseAdmin();
  const { data, error } = await supabase
    .from("companies")
    .select("id, name, type")
    .order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
}

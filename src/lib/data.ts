import "server-only";
import { requireUser } from "@/lib/auth";
import type { Company, Job } from "@/lib/types";

export async function getJobs(): Promise<Job[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("jobs")
    .select("id, name, address, status, created_at, gc:companies(id, name)")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Job[];
}

export async function getCompanies(): Promise<Company[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("companies")
    .select("id, name, type")
    .order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
}

"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { JOB_STATUSES, type JobStatus } from "@/lib/types";

export type AddJobState = { error?: string; ok?: boolean };

export async function addJob(
  _prev: AddJobState,
  formData: FormData,
): Promise<AddJobState> {
  await requireSession();
  const supabase = supabaseAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim() || null;
  const gcName = String(formData.get("gc") ?? "").trim();
  const statusInput = String(formData.get("status") ?? "bidding");
  const status: JobStatus = (JOB_STATUSES as readonly string[]).includes(statusInput)
    ? (statusInput as JobStatus)
    : "bidding";

  if (!name) return { error: "Job name is required." };

  // Find the GC by name (case-insensitive), or create it.
  let gcCompanyId: string | null = null;
  if (gcName) {
    const { data: existing, error: findError } = await supabase
      .from("companies")
      .select("id")
      .ilike("name", gcName.replace(/[\\%_]/g, (c) => `\\${c}`))
      .limit(1)
      .maybeSingle();
    if (findError) return { error: findError.message };

    if (existing) {
      gcCompanyId = existing.id;
    } else {
      const { data: created, error: createError } = await supabase
        .from("companies")
        .insert({ name: gcName, type: "gc" })
        .select("id")
        .single();
      if (createError) return { error: createError.message };
      gcCompanyId = created.id;
    }
  }

  const { error } = await supabase
    .from("jobs")
    .insert({ name, address, gc_company_id: gcCompanyId, status });
  if (error) return { error: error.message };

  revalidatePath("/jobs");
  return { ok: true };
}

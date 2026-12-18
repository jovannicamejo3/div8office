"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import { audit } from "@/lib/signoffs/data";
import { imageSize } from "@/lib/signoffs/image-size";
import { importJobSetup, parseJobSetup } from "@/lib/signoffs/job-setup-csv";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Result = { ok: true; message: string } | { ok: false; error: string };
const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{36}$/i.test(s);

/** Job setup CSV: Building, Floor, Room, Mark, Type, Size, Model, NOA. Re-importing updates by name/mark. */
export async function importSetupCsv(jobId: string, _prev: Result | null, form: FormData): Promise<Result> {
  try {
    const session = await requireSession();
    if (!isUuid(jobId)) throw new Error("Bad job.");
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) throw new Error("Choose a CSV file.");
    if (file.size > 2 * 1024 * 1024) throw new Error("That file is over 2 MB.");
    const { rows, errors } = parseJobSetup(await file.text());
    if (errors.length) throw new Error(errors.slice(0, 5).join(" "));
    if (!rows.length) throw new Error("The file has no openings.");
    await importJobSetup(supabaseAdmin(), jobId, rows);
    await audit(null, "job_setup.imported", { actor: session.name, detail: { jobId, openings: rows.length, file: file.name } });
    revalidatePath(`/sign-offs/${jobId}`);
    return { ok: true, message: `Imported ${rows.length} openings.` };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Upload one architect plan sheet image and map the rooms it shows. */
export async function uploadPlanSheet(jobId: string, _prev: Result | null, form: FormData): Promise<Result> {
  try {
    const session = await requireSession();
    if (!isUuid(jobId)) throw new Error("Bad job.");
    const file = form.get("file");
    const label = String(form.get("label") ?? "").trim().slice(0, 120);
    const roomIds = form.getAll("rooms").filter(isUuid);
    if (!label) throw new Error("Give the sheet a label, like “A-101A Floor 1 plan, west half”.");
    if (!(file instanceof File) || file.size === 0) throw new Error("Choose the plan image (JPEG or PNG).");
    if (file.size > 15 * 1024 * 1024) throw new Error("That image is over 15 MB.");
    if (!/^image\/(jpeg|png)$/.test(file.type)) throw new Error("Plan sheets must be JPEG or PNG. Export the PDF page as an image first.");
    const bytes = Buffer.from(await file.arrayBuffer());
    const size = imageSize(bytes);
    const db = supabaseAdmin();
    const path = `${jobId}/${crypto.randomUUID()}.${file.type === "image/png" ? "png" : "jpg"}`;
    const up = await db.storage.from("plan-sheets").upload(path, bytes, { contentType: file.type });
    if (up.error) throw new Error(up.error.message);
    const { count } = await db.from("plan_sheets").select("id", { count: "exact", head: true }).eq("job_id", jobId);
    const ins = await db
      .from("plan_sheets")
      .insert({ job_id: jobId, label, image_path: path, width: size?.width ?? null, height: size?.height ?? null, sort: count ?? 0 })
      .select("id")
      .single();
    if (ins.error) throw new Error(ins.error.message);
    if (roomIds.length) {
      const m = await db.from("plan_sheet_rooms").insert(roomIds.map((room_id) => ({ plan_sheet_id: ins.data.id, room_id })));
      if (m.error) throw new Error(m.error.message);
    }
    await audit(null, "plan_sheet.uploaded", { actor: session.name, detail: { jobId, label, rooms: roomIds.length } });
    revalidatePath(`/sign-offs/${jobId}`);
    return { ok: true, message: `Uploaded ${label}.` };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Change which rooms a plan sheet covers. */
export async function setPlanRooms(jobId: string, planId: string, _prev: Result | null, form: FormData): Promise<Result> {
  try {
    await requireSession();
    if (!isUuid(jobId) || !isUuid(planId)) throw new Error("Bad request.");
    const roomIds = form.getAll("rooms").filter(isUuid);
    const db = supabaseAdmin();
    const del = await db.from("plan_sheet_rooms").delete().eq("plan_sheet_id", planId);
    if (del.error) throw new Error(del.error.message);
    if (roomIds.length) {
      const m = await db.from("plan_sheet_rooms").insert(roomIds.map((room_id) => ({ plan_sheet_id: planId, room_id })));
      if (m.error) throw new Error(m.error.message);
    }
    revalidatePath(`/sign-offs/${jobId}`);
    return { ok: true, message: "Rooms saved." };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

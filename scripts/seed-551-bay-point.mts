// Seed the 551 Bay Point Rd job for sign-off sheets.
//
//   node --no-warnings --env-file=.env.local scripts/seed-551-bay-point.mts [path/to/job-setup.csv]
//
// Safe to run again: it finds or updates the company, job, areas, rooms,
// openings and plan sheets instead of duplicating them. Needs SUPABASE_URL and
// SUPABASE_SECRET_KEY, and the sign-off migration applied.
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { importJobSetup, parseCsv, parseJobSetup } from "../src/lib/signoffs/job-setup-csv.ts";

const JOB = {
  name: "551 Bay Point Rd Residence",
  address: "551 Bay Point Rd, Miami, FL",
  proposal: "1091479 rev 8",
  gc: "Mocca Group",
};
const SEED_DIR = new URL("../seed/", import.meta.url).pathname;
const csvPath = process.argv[2] ?? join(SEED_DIR, "job-setup-551-bay-point-demo.csv");
const plansCsv = join(SEED_DIR, "plan-sheets-551-bay-point.csv");

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SECRET_KEY (e.g. node --env-file=.env.local ...).");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

function must<T>(r: { data: T | null; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data as T;
}

/** Width and height from a JPEG's start-of-frame marker. */
function jpegSize(buf: Buffer): { width: number; height: number } | null {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}

// 1. GC company
let gc: { id: string } | null = must(await db.from("companies").select("id").ilike("name", JOB.gc).maybeSingle(), "find GC");
if (!gc) gc = must(await db.from("companies").insert({ name: JOB.gc, type: "gc" }).select("id").single(), "create GC");

// 2. Job
let job: { id: string } | null = must(await db.from("jobs").select("id").eq("name", JOB.name).maybeSingle(), "find job");
const jobFields = { address: JOB.address, proposal: JOB.proposal, gc_company_id: gc!.id, status: "in_progress" };
if (job) must(await db.from("jobs").update(jobFields).eq("id", job.id).select("id"), "update job");
else job = must(await db.from("jobs").insert({ name: JOB.name, ...jobFields }).select("id").single(), "create job");
const jobId = job!.id as string;

// 3. Job setup CSV
const { rows, errors } = parseJobSetup(readFileSync(csvPath, "utf8"));
if (errors.length) {
  console.error(`${basename(csvPath)} has problems:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
const counts = await importJobSetup(db as never, jobId, rows);

// 4. Plan sheets: upload images, then map rooms to sheets
const rooms = must(await db.from("rooms").select("id, name").eq("job_id", jobId), "rooms") as { id: string; name: string }[];
const roomId = new Map(rooms.map((r) => [r.name, r.id]));
const [, ...planRows] = parseCsv(readFileSync(plansCsv, "utf8"));
let sort = 0;
for (const [file, label, roomList] of planRows) {
  const bytes = readFileSync(join(SEED_DIR, file));
  const objectPath = `${jobId}/${basename(file)}`;
  const up = await db.storage.from("plan-sheets").upload(objectPath, bytes, { contentType: "image/jpeg", upsert: true });
  if (up.error) throw new Error(`upload ${file}: ${up.error.message}`);
  const size = jpegSize(bytes);
  const existing: { id: string } | null = must(await db.from("plan_sheets").select("id").eq("job_id", jobId).eq("label", label).maybeSingle(), "find plan");
  const fields = { job_id: jobId, label, image_path: objectPath, width: size?.width ?? null, height: size?.height ?? null, sort: sort++ };
  const sheet: { id: string } = existing
    ? must(await db.from("plan_sheets").update(fields).eq("id", existing.id).select("id").single(), "update plan")
    : must(await db.from("plan_sheets").insert(fields).select("id").single(), "create plan");
  const links = roomList
    .split(";")
    .map((n) => n.trim())
    .filter(Boolean)
    .map((n) => {
      const id = roomId.get(n);
      if (!id) throw new Error(`Plan ${label}: no room named "${n}"`);
      return { plan_sheet_id: sheet!.id, room_id: id };
    });
  must(await db.from("plan_sheet_rooms").upsert(links, { onConflict: "plan_sheet_id,room_id" }).select("room_id"), "map rooms");
}

console.log(
  `Seeded "${JOB.name}" (${JOB.gc}, proposal ${JOB.proposal}): ${counts.buildings} buildings, ${counts.floors} areas, ` +
    `${counts.rooms} rooms, ${counts.openings} openings, ${planRows.length} plan sheets.`,
);

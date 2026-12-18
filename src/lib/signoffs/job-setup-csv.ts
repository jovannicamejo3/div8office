// Job setup import: Building > Floor > Room > Opening from a CSV.
// No "@/" imports: scripts/seed-551-bay-point.mts runs this file directly with Node.
//
// Columns (header row required, any order, case-insensitive):
//   building, floor, room, mark, type, size, model, noa
// "floor" is the area name shown when picking (e.g. "Floor 1", "Ancillary bldg").

export type SetupRow = {
  building: string;
  floor: string;
  room: string;
  mark: string;
  type: string;
  size: string;
  model: string;
  noa: string;
};

export type ParseResult = { rows: SetupRow[]; errors: string[] };

const REQUIRED = ["building", "floor", "room", "mark"] as const;
const COLUMNS = ["building", "floor", "room", "mark", "type", "size", "model", "noa"] as const;

/** RFC 4180-ish CSV: commas, quoted fields with "" escapes, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f.trim() !== "")) out.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) out.push(row);
  return out;
}

export function parseJobSetup(text: string): ParseResult {
  const table = parseCsv(text);
  const errors: string[] = [];
  if (table.length === 0) return { rows: [], errors: ["The file is empty."] };
  const header = table[0].map((h) => h.trim().toLowerCase());
  const idx = Object.fromEntries(COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<(typeof COLUMNS)[number], number>;
  for (const r of REQUIRED) if (idx[r] < 0) errors.push(`Missing column "${r}".`);
  if (errors.length) return { rows: [], errors };

  const rows: SetupRow[] = [];
  const seen = new Map<string, number>();
  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (c: (typeof COLUMNS)[number]) => (idx[c] >= 0 ? (cells[idx[c]] ?? "").trim() : "");
    const row = Object.fromEntries(COLUMNS.map((c) => [c, get(c)])) as SetupRow;
    const missing = REQUIRED.filter((c) => !row[c]);
    if (missing.length) {
      errors.push(`Line ${line}: missing ${missing.join(", ")}.`);
      return;
    }
    const key = row.mark.toUpperCase();
    if (seen.has(key)) {
      errors.push(`Line ${line}: opening mark ${row.mark} repeats line ${seen.get(key)}.`);
      return;
    }
    seen.set(key, line);
    rows.push(row);
  });
  return { rows, errors };
}

/** Minimal shape of the Supabase client this needs (keeps this file free of app imports). */
type Db = {
  from: (table: string) => {
    upsert: (values: object | object[], opts?: object) => { select: (cols: string) => PromiseLike<{ data: { id: string; [k: string]: unknown }[] | null; error: { message: string } | null }> };
  };
};

/**
 * Create or update the job's buildings, floors, rooms and openings from parsed
 * rows. Re-importing the same file is safe: everything is matched by name/mark.
 */
export async function importJobSetup(db: Db, jobId: string, rows: SetupRow[]) {
  const must = <T>(r: { data: T | null; error: { message: string } | null }, what: string): T => {
    if (r.error || !r.data) throw new Error(`Import failed at ${what}: ${r.error?.message ?? "no data"}`);
    return r.data;
  };
  const order = <K>(xs: K[]) => [...new Set(xs)];

  const buildingNames = order(rows.map((r) => r.building));
  const buildings = must(
    await db.from("buildings").upsert(buildingNames.map((name, sort) => ({ job_id: jobId, name, sort })), { onConflict: "job_id,name" }).select("id, name"),
    "buildings",
  );
  const bId = new Map(buildings.map((b) => [b.name as string, b.id]));

  const floorKeys = order(rows.map((r) => `${r.building}\u0000${r.floor}`));
  const floors = must(
    await db
      .from("floors")
      .upsert(
        floorKeys.map((k, sort) => {
          const [b, f] = k.split("\u0000");
          return { job_id: jobId, building_id: bId.get(b), name: f, sort };
        }),
        { onConflict: "building_id,name" },
      )
      .select("id, name, building_id"),
    "floors",
  );
  const fId = new Map(floors.map((f) => [`${f.building_id}\u0000${f.name}`, f.id]));

  const roomKeys = order(rows.map((r) => `${r.building}\u0000${r.floor}\u0000${r.room}`));
  const rooms = must(
    await db
      .from("rooms")
      .upsert(
        roomKeys.map((k, sort) => {
          const [b, f, room] = k.split("\u0000");
          return { job_id: jobId, floor_id: fId.get(`${bId.get(b)}\u0000${f}`), name: room, sort };
        }),
        { onConflict: "floor_id,name" },
      )
      .select("id, name, floor_id"),
    "rooms",
  );
  const rId = new Map(rooms.map((r) => [`${r.floor_id}\u0000${r.name}`, r.id]));

  const openings = must(
    await db
      .from("openings")
      .upsert(
        rows.map((r, sort) => ({
          job_id: jobId,
          room_id: rId.get(`${fId.get(`${bId.get(r.building)}\u0000${r.floor}`)}\u0000${r.room}`),
          mark: r.mark,
          type: r.type || null,
          size: r.size || null,
          model: r.model || null,
          noa: r.noa || null,
          sort,
        })),
        { onConflict: "job_id,mark" },
      )
      .select("id"),
    "openings",
  );
  return { buildings: buildings.length, floors: floors.length, rooms: rooms.length, openings: openings.length };
}

import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertEditable, isLocked, SheetLockedError } from "@/lib/signoffs/rules";

describe("sheet lock (app guard)", () => {
  it("drafts and sent sheets are editable", () => {
    expect(() => assertEditable({ number: 1, status: "draft", locked_at: null })).not.toThrow();
    expect(() => assertEditable({ number: 1, status: "sent", locked_at: null })).not.toThrow();
  });
  it("signed, deemed-accepted and void sheets are not", () => {
    for (const status of ["signed", "deemed_accepted"] as const) {
      expect(() => assertEditable({ number: 142, status, locked_at: "2026-12-18T15:00:00Z" })).toThrow(SheetLockedError);
    }
    expect(() => assertEditable({ number: 142, status: "void", locked_at: null })).toThrow(/SO-0142 is locked/);
    expect(isLocked({ status: "draft", locked_at: "2026-12-18T15:00:00Z" })).toBe(true);
  });
});

// Database-level immutability: runs against a real Postgres with the migrations
// applied (see README "Tests"). Skipped when TEST_DATABASE_URL isn't set.
const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)("sheet lock (database triggers)", () => {
  const db = new Client({ connectionString: url });
  let sheetId = "";

  beforeAll(async () => {
    await db.connect();
    await db.query("begin");
    const job = await db.query("insert into jobs (name) values ('Lock test job') returning id");
    const tpl = await db.query("select id, terms_version from signoff_templates where key = 'install' and is_current");
    const sheet = await db.query(
      "insert into sheets (job_id, template_id, terms_version) values ($1, $2, $3) returning id",
      [job.rows[0].id, tpl.rows[0].id, tpl.rows[0].terms_version],
    );
    sheetId = sheet.rows[0].id;
    await db.query("insert into sheet_issues (sheet_id, details) values ($1, 'Scratched frame')", [sheetId]);
    await db.query("insert into sheet_marks (sheet_id, strokes) values ($1, '[[[1,1],[2,2]]]')", [sheetId]);
    await db.query(
      `insert into signatures (sheet_id, signer_name, method, strokes, terms_accepted) values ($1, 'Mike Torres', 'foreman_phone', '[]', true)`,
      [sheetId],
    );
    // Lock it, exactly as signing does: one update that sets status, lock time and the PDF.
    await db.query(
      "update sheets set status = 'signed', locked_at = now(), pdf_path = 'x.pdf', pdf_sha256 = 'abc' where id = $1",
      [sheetId],
    );
  });

  afterAll(async () => {
    await db.query("rollback").catch(() => {});
    await db.end();
  });

  async function expectRefused(sql: string, params: unknown[]) {
    await db.query("savepoint s");
    await expect(db.query(sql, params)).rejects.toThrow(/locked/);
    await db.query("rollback to savepoint s");
  }

  it("refuses any update to a locked sheet", async () => {
    await expectRefused("update sheets set notes = 'changed' where id = $1", [sheetId]);
    await expectRefused("update sheets set status = 'draft', locked_at = null where id = $1", [sheetId]);
  });

  it("refuses deleting a locked sheet", async () => {
    await expectRefused("delete from sheets where id = $1", [sheetId]);
  });

  it("refuses changing its issues, marks and signatures", async () => {
    await expectRefused("update sheet_issues set details = 'x' where sheet_id = $1", [sheetId]);
    await expectRefused("insert into sheet_issues (sheet_id, details) values ($1, 'new')", [sheetId]);
    await expectRefused("delete from sheet_issues where sheet_id = $1", [sheetId]);
    await expectRefused("update sheet_marks set strokes = '[]' where sheet_id = $1", [sheetId]);
    await expectRefused("delete from signatures where sheet_id = $1", [sheetId]);
  });

  it("still allows logging events and shares against it", async () => {
    await db.query("insert into sheet_events (sheet_id, kind) values ($1, 'pdf_emailed')", [sheetId]);
    const r = await db.query("select count(*)::int n from sheet_events where sheet_id = $1", [sheetId]);
    expect(r.rows[0].n).toBe(1);
  });

  it("can't be marked signed without a PDF and its hash", async () => {
    const tpl = await db.query("select id, terms_version, (select job_id from sheets where id = $1) job from signoff_templates where key = 'install'", [sheetId]);
    const s2 = await db.query("insert into sheets (job_id, template_id, terms_version) values ($1, $2, $3) returning id", [tpl.rows[0].job, tpl.rows[0].id, tpl.rows[0].terms_version]);
    await db.query("savepoint s");
    await expect(db.query("update sheets set status = 'signed', locked_at = now() where id = $1", [s2.rows[0].id])).rejects.toThrow(/check constraint/);
    await db.query("rollback to savepoint s");
  });
});

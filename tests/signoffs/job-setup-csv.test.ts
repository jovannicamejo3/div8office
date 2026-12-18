import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCsv, parseJobSetup } from "@/lib/signoffs/job-setup-csv";

describe("job setup CSV", () => {
  it("parses quoted fields, escaped quotes and CRLF", () => {
    expect(parseCsv('a,"b, c","say ""hi"""\r\n1,2,3\r\n')).toEqual([["a", "b, c", 'say "hi"'], ["1", "2", "3"]]);
  });
  it("reads the 551 Bay Point demo file: 38 openings, 3 areas", () => {
    const { rows, errors } = parseJobSetup(readFileSync("seed/job-setup-551-bay-point-demo.csv", "utf8"));
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(38);
    expect([...new Set(rows.map((r) => r.floor))]).toEqual(["Floor 1", "Floor 2", "Ancillary bldg"]);
  });
  it("reports missing columns, missing values and repeated marks", () => {
    expect(parseJobSetup("building,floor,room\nA,B,C").errors).toEqual(['Missing column "mark".']);
    const r = parseJobSetup("building,floor,room,mark\nA,F1,Den,W-1\nA,F1,,W-2\nA,F1,Den,w-1\n");
    expect(r.rows).toHaveLength(1);
    expect(r.errors).toEqual(["Line 3: missing room.", "Line 4: opening mark w-1 repeats line 2."]);
  });
});

import { describe, expect, it } from "vitest";
import { signBlockers, toggleChecklistItem, unexplainedChecklistItems } from "@/lib/signoffs/rules";

const ITEMS = 6;
const all = { "0": true, "1": true, "2": true, "3": true, "4": true, "5": true };
const ready = { signerName: "Mike Torres", signatureStrokeCount: 3, termsAccepted: true, status: "draft" as const };

describe("unexplained checklist items block signing", () => {
  it("allows signing when every item is checked", () => {
    const n = unexplainedChecklistItems(ITEMS, all, []).length;
    expect(signBlockers({ ...ready, unexplainedCount: n })).toEqual([]);
  });

  it("blocks signing while an unchecked item has no explanation", () => {
    const checklist = { ...all, "3": false };
    const unexplained = unexplainedChecklistItems(ITEMS, checklist, []);
    expect(unexplained).toEqual([3]);
    const blockers = signBlockers({ ...ready, unexplainedCount: unexplained.length });
    expect(blockers).toHaveLength(1);
    expect(blockers[0]).toMatch(/1 checklist item is not checked and not explained/);
  });

  it("an empty linked issue is not an explanation", () => {
    const checklist = { ...all, "3": false };
    expect(unexplainedChecklistItems(ITEMS, checklist, [{ check_index: 3, details: "   " }])).toEqual([3]);
  });

  it("a linked issue with details explains the item and unblocks signing", () => {
    const checklist = { ...all, "3": false };
    const issues = [{ check_index: 3, details: "Lock keeper missing; part ordered, install next visit." }];
    expect(unexplainedChecklistItems(ITEMS, checklist, issues)).toEqual([]);
  });

  it("an issue linked to a different item doesn't explain this one", () => {
    const checklist = { ...all, "3": false, "4": false };
    expect(unexplainedChecklistItems(ITEMS, checklist, [{ check_index: 4, details: "Cracked lite" }])).toEqual([3]);
  });

  it("issues added by hand (no checklist link) never explain a checklist item", () => {
    expect(unexplainedChecklistItems(ITEMS, { ...all, "0": false }, [{ check_index: null, details: "Scratch" }])).toEqual([0]);
  });

  it("missing name, terms or signature each block too", () => {
    expect(signBlockers({ signerName: "", signatureStrokeCount: 0, termsAccepted: false, status: "draft", unexplainedCount: 0 })).toHaveLength(3);
  });

  it("re-checking an item removes its linked issues", () => {
    const issues = [
      { id: "a", check_index: 3 },
      { id: "b", check_index: null },
      { id: "c", check_index: 3 },
    ];
    const r = toggleChecklistItem({ ...all, "3": false }, issues, 3);
    expect(r.checklist["3"]).toBe(true);
    expect(r.issues.map((x) => x.id)).toEqual(["b"]);
    expect(r.removedIssues.map((x) => x.id)).toEqual(["a", "c"]);
  });

  it("unchecking keeps every issue", () => {
    const issues = [{ id: "b", check_index: null }];
    const r = toggleChecklistItem(all, issues, 2);
    expect(r.checklist["2"]).toBe(false);
    expect(r.issues).toEqual(issues);
  });
});

import { describe, expect, it } from "vitest";
import { areaCompletion, areaCompletionText } from "@/lib/signoffs/rules";

describe("area completion status", () => {
  it("is COMPLETE when every opening is installed with no punch and no issues", () => {
    const c = areaCompletion(["installed", "installed", "installed"], 0);
    expect(c.complete).toBe(true);
    expect(areaCompletionText(c)).toMatch(/^Area status: COMPLETE\. All 3 openings installed/);
  });

  it("is NOT COMPLETE with a punch item", () => {
    const c = areaCompletion(["installed", "punch"], 0);
    expect(c).toMatchObject({ complete: false, notInstalled: 1, punch: 1 });
    expect(areaCompletionText(c)).toBe("Area status: NOT COMPLETE. 1 of 2 openings not installed, 1 punch item and 0 open issues.");
  });

  it("is NOT COMPLETE with an opening that isn't ready", () => {
    expect(areaCompletion(["installed", "not_ready"], 0)).toMatchObject({ complete: false, notInstalled: 1, punch: 0 });
  });

  it("is NOT COMPLETE with an open issue even if every opening is installed", () => {
    const c = areaCompletion(["installed", "installed"], 1);
    expect(c.complete).toBe(false);
    expect(areaCompletionText(c)).toMatch(/0 of 2 openings not installed, 0 punch items and 1 open issue\./);
  });

  it("is NOT COMPLETE when no area (no openings) is picked", () => {
    expect(areaCompletion([], 0).complete).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import {
  addBusinessDays,
  businessDaysSince,
  deemedAcceptanceDate,
  isBusinessDay,
  isPastDeadline,
  usFederalHolidays,
} from "@/lib/signoffs/business-days";

// Noon Eastern = 17:00Z in winter, so the Miami calendar date is unambiguous.
const sentAt = (iso: string) => new Date(`${iso}T17:00:00Z`);

describe("deemed-acceptance date: 5 business days after delivery", () => {
  it("matches the prototype: emailed Wed Dec 16 2026 → Wed Dec 23", () => {
    expect(deemedAcceptanceDate(sentAt("2026-12-16"))).toBe("2026-12-23");
  });

  it("skips Christmas: emailed Fri Dec 18 2026 → Mon Dec 28", () => {
    expect(deemedAcceptanceDate(sentAt("2026-12-18"))).toBe("2026-12-28");
  });

  it("skips Christmas and the weekend: emailed Tue Dec 22 2026 → Wed Dec 30", () => {
    expect(deemedAcceptanceDate(sentAt("2026-12-22"))).toBe("2026-12-30");
  });

  it("skips Thanksgiving: emailed Tue Nov 24 2026 → Wed Dec 2", () => {
    // Nov 25 (1), Nov 26 Thanksgiving skipped, Nov 27 (2), Nov 30 (3), Dec 1 (4), Dec 2 (5)
    expect(deemedAcceptanceDate(sentAt("2026-11-24"))).toBe("2026-12-02");
  });

  it("delivery on a weekend starts counting on Monday", () => {
    expect(deemedAcceptanceDate(sentAt("2026-12-12"))).toBe("2026-12-18"); // Sat → Mon 14..Fri 18
  });

  it("uses the Miami date, not UTC, for a late-evening send", () => {
    // 9:30 PM Eastern on Wed Dec 16 is already Dec 17 in UTC.
    expect(deemedAcceptanceDate(new Date("2026-12-17T02:30:00Z"))).toBe("2026-12-23");
  });

  it("observes holidays that fall on weekends (Jul 4 2026 is a Saturday → Fri Jul 3)", () => {
    expect(usFederalHolidays(2026).has("2026-07-03")).toBe(true);
    expect(isBusinessDay("2026-07-03")).toBe(false);
  });

  it("puts New Year's Day 2028 (a Saturday) on Fri Dec 31 2027", () => {
    expect(isBusinessDay("2027-12-31")).toBe(false);
    expect(addBusinessDays("2027-12-30", 1)).toBe("2028-01-03");
  });

  it("counts reminder days 2 and 4 and the deadline", () => {
    expect(businessDaysSince("2026-12-16", "2026-12-18")).toBe(2); // Thu 17, Fri 18
    expect(businessDaysSince("2026-12-16", "2026-12-20")).toBe(2); // weekend adds nothing
    expect(businessDaysSince("2026-12-16", "2026-12-22")).toBe(4);
    expect(isPastDeadline("2026-12-23", "2026-12-23")).toBe(false); // still the GC's last day
    expect(isPastDeadline("2026-12-23", "2026-12-24")).toBe(true);
  });
});

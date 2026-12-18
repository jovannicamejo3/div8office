// The business rules for a sign-off sheet, as pure functions (unit-tested).
import type { Issue, OpeningStatus, SheetStatus } from "./model";

// ---------- Install checklist ----------

/**
 * Checklist items that are unchecked and not explained. An unchecked item is
 * explained when it has a linked issue (check_index) whose details say why and
 * how it gets fixed.
 */
export function unexplainedChecklistItems(
  itemCount: number,
  checklist: Record<string, boolean>,
  issues: Pick<Issue, "check_index" | "details">[],
): number[] {
  const out: number[] = [];
  for (let i = 0; i < itemCount; i++) {
    if (checklist[String(i)]) continue;
    const explained = issues.some((x) => x.check_index === i && x.details.trim().length > 0);
    if (!explained) out.push(i);
  }
  return out;
}

/**
 * Tick or untick a checklist item. Re-checking an item removes the issues
 * linked to it (they were only there to explain why it wasn't checked).
 */
export function toggleChecklistItem<T extends Pick<Issue, "check_index">>(
  checklist: Record<string, boolean>,
  issues: T[],
  index: number,
): { checklist: Record<string, boolean>; issues: T[]; removedIssues: T[] } {
  const nowChecked = !checklist[String(index)];
  const next = { ...checklist, [String(index)]: nowChecked };
  if (!nowChecked) return { checklist: next, issues, removedIssues: [] };
  return {
    checklist: next,
    issues: issues.filter((x) => x.check_index !== index),
    removedIssues: issues.filter((x) => x.check_index === index),
  };
}

// ---------- Signing gate ----------

export type SignInputs = {
  signerName: string;
  signatureStrokeCount: number;
  termsAccepted: boolean;
  unexplainedCount: number;
  status: SheetStatus;
};

/** Everything still stopping "Sign and lock". Empty means it can be signed. */
export function signBlockers(i: SignInputs): string[] {
  const out: string[] = [];
  if (i.status !== "draft" && i.status !== "sent") out.push("This sheet is already locked.");
  if (i.unexplainedCount > 0) {
    out.push(
      `${i.unexplainedCount} checklist ${i.unexplainedCount === 1 ? "item is" : "items are"} not checked and not explained. Go back to Area and add the reason and fix plan before signing.`,
    );
  }
  if (!i.signerName.trim()) out.push("Enter the GC's name.");
  if (!i.termsAccepted) out.push("Tick that you have read and agree to the terms.");
  if (i.signatureStrokeCount === 0) out.push("Sign in the box.");
  return out;
}

// ---------- Area completion ----------

export type AreaCompletion = {
  complete: boolean;
  total: number;
  notInstalled: number;
  punch: number;
  openIssues: number;
};

/**
 * COMPLETE only when there is at least one opening, every opening is
 * Installed, there are no punch items and no open issues.
 */
export function areaCompletion(statuses: OpeningStatus[], openIssues: number): AreaCompletion {
  const total = statuses.length;
  const notInstalled = statuses.filter((s) => s !== "installed").length;
  const punch = statuses.filter((s) => s === "punch").length;
  return { complete: total > 0 && notInstalled === 0 && punch === 0 && openIssues === 0, total, notInstalled, punch, openIssues };
}

export function areaCompletionText(c: AreaCompletion): string {
  if (c.complete) return `Area status: COMPLETE. All ${c.total} openings installed, no open punch items or issues.`;
  return `Area status: NOT COMPLETE. ${c.notInstalled} of ${c.total} openings not installed, ${c.punch} punch ${c.punch === 1 ? "item" : "items"} and ${c.openIssues} open ${c.openIssues === 1 ? "issue" : "issues"}.`;
}

// ---------- Lock ----------

export const isLocked = (s: { status: SheetStatus; locked_at: string | null }) =>
  s.locked_at !== null || s.status === "signed" || s.status === "deemed_accepted";

export class SheetLockedError extends Error {
  constructor(number: string) {
    super(`Sheet ${number} is locked. A fix needs a new sheet linked to this one.`);
    this.name = "SheetLockedError";
  }
}

/** Server-side guard every mutation calls before writing (the database enforces it too). */
export function assertEditable(s: { number: number; status: SheetStatus; locked_at: string | null }) {
  if (isLocked(s) || s.status === "void") throw new SheetLockedError(`SO-${String(s.number).padStart(4, "0")}`);
}

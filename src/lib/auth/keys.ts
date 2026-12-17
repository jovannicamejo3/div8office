import "server-only";
import { createHmac } from "node:crypto";

// Keys look like D8-XXXX-XXXX-XXXX. Staff may type them in any case, with or
// without dashes or the D8 prefix; normalizeKey() reduces all of that to the
// 12 characters that are hashed.
export function normalizeKey(input: string): string | null {
  const chars = input.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^D8/, "");
  return /^[A-Z0-9]{12}$/.test(chars) ? chars : null;
}

export function hashKey(normalized: string): string {
  const pepper = process.env.ACCESS_KEY_PEPPER;
  if (!pepper) throw new Error("Set ACCESS_KEY_PEPPER in .env.local (see .env.example).");
  return createHmac("sha256", pepper).update(`d8-key:${normalized}`).digest("hex");
}

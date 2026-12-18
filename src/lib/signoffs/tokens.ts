import "server-only";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";

// Single-purpose link tokens: "<id>.<hmac>". The HMAC binds the token to its
// purpose ("sign", "view", "open"), so a share link can't be used to sign.
// Only SHA-256(token) is stored; the token can be rebuilt from its id (for
// "Copy signing link") because it's derived from a server secret.

export type TokenPurpose = "sign" | "view" | "open";

function secret(): string {
  const s = process.env.SIGNOFF_LINK_SECRET ?? process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("Set SIGNOFF_LINK_SECRET (32+ random characters).");
  return s;
}

const mac = (purpose: TokenPurpose, id: string) => createHmac("sha256", secret()).update(`d8-${purpose}:${id}`).digest("base64url");

export function tokenFor(purpose: TokenPurpose, id: string): string {
  return `${id}.${mac(purpose, id)}`;
}

export function newToken(purpose: TokenPurpose): { id: string; token: string; hash: string } {
  const id = randomUUID();
  const token = tokenFor(purpose, id);
  return { id, token, hash: sha256(token) };
}

/** The id inside a token, if the token is authentic for this purpose. */
export function verifyToken(purpose: TokenPurpose, token: string): string | null {
  const [id, sig] = token.split(".");
  if (!id || !sig || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(mac(purpose, id));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

export const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");

export async function requestInfo(): Promise<{ ip: string | null; userAgent: string | null }> {
  const h = await headers();
  return {
    ip: (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim() || null,
    userAgent: h.get("user-agent")?.slice(0, 400) ?? null,
  };
}

/** Public base URL for links in emails and QR codes. */
export async function appUrl(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

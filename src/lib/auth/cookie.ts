// Signed session cookie: "<sessionId>.<expiresUnix>.<hmac>".
// The proxy checks the signature and expiry on every request without a
// database call; server code then checks the session row in Supabase so a
// revoked key or session stops working at once. No "server-only" import:
// src/proxy.ts uses this too (Proxy runs on the Node.js runtime).
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "d8_session";
export const SESSION_DAYS = 60;

function sign(payload: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Set SESSION_SECRET (32+ random characters) in .env.local.");
  }
  return createHmac("sha256", secret).update(`d8-session:${payload}`).digest("base64url");
}

export function encodeSessionCookie(sessionId: string, expiresAt: Date): string {
  const payload = `${sessionId}.${Math.floor(expiresAt.getTime() / 1000)}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the session id if the cookie is authentic and unexpired, else null. */
export function verifySessionCookie(value: string | undefined): string | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^\d+$/.test(exp)) return null;
  let expected: string;
  try {
    expected = sign(`${id}.${exp}`);
  } catch {
    return null;
  }
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  return id;
}

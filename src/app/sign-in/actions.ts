"use server";

import { headers } from "next/headers";
import { hashKey, normalizeKey } from "@/lib/auth/keys";
import { startSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type SignInResult = { ok: true; next: string } | { ok: false; error: string };

const DB_DOWN = "Can't reach the office database right now. Try again in a minute; if it keeps happening, tell the office manager.";

/** Log the real cause on the server (Vercel runtime logs) without leaking it to the visitor. */
function logDbError(step: string, error: { message?: string; code?: string } | null) {
  console.error(`[sign-in] ${step} failed:`, error?.code ?? "", error?.message ?? error);
}

const WINDOW_MINUTES = 15;
const MAX_FAILURES = 8;

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

function safeNext(next: unknown) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function signIn(rawKey: string, next?: string): Promise<SignInResult> {
  let db: ReturnType<typeof supabaseAdmin>;
  try {
    db = supabaseAdmin();
  } catch (e) {
    console.error("[sign-in] Supabase is not configured:", (e as Error).message);
    return { ok: false, error: DB_DOWN };
  }
  const ip = await clientIp();
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();

  const { count, error: countError } = await db
    .from("sign_in_attempts")
    .select("id", { count: "exact", head: true })
    .eq("ip", ip)
    .gte("created_at", since);
  if (countError) {
    logDbError("rate-limit check", countError);
    return { ok: false, error: DB_DOWN };
  }
  if ((count ?? 0) >= MAX_FAILURES) {
    return { ok: false, error: `Too many tries. Wait ${WINDOW_MINUTES} minutes, then try again.` };
  }

  const normalized = normalizeKey(rawKey);
  const { data: key, error: lookupError } = normalized
    ? await db
        .from("access_keys")
        .select("id")
        .eq("key_hash", hashKey(normalized))
        .is("revoked_at", null)
        .maybeSingle()
    : { data: null, error: null };
  if (lookupError) {
    logDbError("key lookup", lookupError);
    return { ok: false, error: DB_DOWN };
  }

  if (!key) {
    const { error: logError } = await db.from("sign_in_attempts").insert({ ip });
    if (logError) logDbError("recording a failed attempt", logError);
    // A short pause makes guessing slower without bothering a real person.
    await new Promise((r) => setTimeout(r, 400));
    return { ok: false, error: "That key didn't work. Check it against your email and try again." };
  }

  try {
    await startSession(key.id);
  } catch (e) {
    console.error("[sign-in] creating the session failed:", (e as Error).message);
    return { ok: false, error: DB_DOWN };
  }
  await db.from("access_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
  return { ok: true, next: safeNext(next) };
}

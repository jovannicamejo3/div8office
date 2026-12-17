"use server";

import { headers } from "next/headers";
import { hashKey, normalizeKey } from "@/lib/auth/keys";
import { startSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type SignInResult = { ok: true; next: string } | { ok: false; error: string };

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
  const db = supabaseAdmin();
  const ip = await clientIp();
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();

  const { count } = await db
    .from("sign_in_attempts")
    .select("id", { count: "exact", head: true })
    .eq("ip", ip)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_FAILURES) {
    return { ok: false, error: `Too many tries. Wait ${WINDOW_MINUTES} minutes, then try again.` };
  }

  const normalized = normalizeKey(rawKey);
  const { data: key } = normalized
    ? await db
        .from("access_keys")
        .select("id")
        .eq("key_hash", hashKey(normalized))
        .is("revoked_at", null)
        .maybeSingle()
    : { data: null };

  if (!key) {
    await db.from("sign_in_attempts").insert({ ip });
    // A short pause makes guessing slower without bothering a real person.
    await new Promise((r) => setTimeout(r, 400));
    return { ok: false, error: "That key didn't work. Check it against your email and try again." };
  }

  await startSession(key.id);
  await db.from("access_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
  return { ok: true, next: safeNext(next) };
}

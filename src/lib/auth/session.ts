import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { encodeSessionCookie, SESSION_COOKIE, SESSION_DAYS, verifySessionCookie } from "./cookie";

export type Session = {
  sessionId: string;
  keyId: string;
  name: string;
  isAdmin: boolean;
};

/**
 * The signed-in staff member, or null. Checks the database, not just the cookie.
 * Wrapped in React's cache() so the header, menu and page share one lookup per request.
 */
export const getSession = cache(async function getSession(): Promise<Session | null> {
  await connection();
  const sessionId = verifySessionCookie((await cookies()).get(SESSION_COOKIE)?.value);
  if (!sessionId) return null;

  const { data } = await supabaseAdmin()
    .from("portal_sessions")
    .select("id, expires_at, revoked_at, key:access_keys(id, name, is_admin, revoked_at)")
    .eq("id", sessionId)
    .maybeSingle();

  const key = data?.key as unknown as
    | { id: string; name: string; is_admin: boolean; revoked_at: string | null }
    | null;
  if (!data || !key || data.revoked_at || key.revoked_at) return null;
  if (new Date(data.expires_at).getTime() < Date.now()) return null;

  return { sessionId: data.id, keyId: key.id, name: key.name, isAdmin: key.is_admin };
});

/** Data Access Layer gate: every page or action that touches data calls this. */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  // /sign-in/expired clears a cookie that is signed but no longer valid.
  if (!session) redirect("/sign-in/expired");
  return session;
}

export async function startSession(keyId: string): Promise<void> {
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const userAgent = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  const { data, error } = await supabaseAdmin()
    .from("portal_sessions")
    .insert({ key_id: keyId, expires_at: expiresAt.toISOString(), user_agent: userAgent })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  (await cookies()).set(SESSION_COOKIE, encodeSessionCookie(data.id, expiresAt), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const sessionId = verifySessionCookie(store.get(SESSION_COOKIE)?.value);
  if (sessionId) {
    await supabaseAdmin()
      .from("portal_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", sessionId);
  }
  store.delete(SESSION_COOKIE);
}

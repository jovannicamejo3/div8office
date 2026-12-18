import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Server-only Supabase client using the SECRET key. It bypasses RLS, so call it
// only after requireSession() (src/lib/auth/session.ts) has checked the visitor.
let client: SupabaseClient | undefined;

export function supabaseAdmin(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local (see .env.example).");
  }
  // The publishable (or legacy anon) key can't read the portal's tables, which
  // would make every sign-in look like a wrong key. Fail loudly instead.
  if (key.startsWith("sb_publishable_")) {
    throw new Error("SUPABASE_SECRET_KEY holds the publishable key. Use a secret key (sb_secret_...).");
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

// Create a staff access key and print it once. Only its hash is stored.
//
//   node --env-file=.env.local scripts/create-key.mjs "Jovanni Camejo" jovanni@example.com [--admin]
//
// Needs SUPABASE_URL, SUPABASE_SECRET_KEY and ACCESS_KEY_PEPPER in .env.local.
// Revoke a key in Supabase: update access_keys set revoked_at = now() where ...
import { createHmac, randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const [name, email] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const isAdmin = process.argv.includes("--admin");
if (!name) {
  console.error('Usage: node --env-file=.env.local scripts/create-key.mjs "Full Name" [email] [--admin]');
  process.exit(1);
}

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const pepper = process.env.ACCESS_KEY_PEPPER;
if (!url || !secret || !pepper) {
  console.error("Set SUPABASE_URL, SUPABASE_SECRET_KEY and ACCESS_KEY_PEPPER in .env.local first.");
  process.exit(1);
}

// No 0/O, 1/I/L or U, so keys read clearly in an email. 12 chars ≈ 59 bits.
const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
const chars = Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const key = `D8-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}`;
// Must match hashKey() in src/lib/auth/keys.ts.
const keyHash = createHmac("sha256", pepper).update(`d8-key:${chars}`).digest("hex");

const db = createClient(url, secret, { auth: { persistSession: false } });
const { error } = await db
  .from("access_keys")
  .insert({ name, email: email ?? null, key_hash: keyHash, key_hint: chars.slice(8), is_admin: isAdmin });
if (error) {
  console.error("Could not save the key:", error.message);
  process.exit(1);
}

console.log(`\nAccess key for ${name}${email ? ` <${email}>` : ""}:\n\n  ${key}\n`);
console.log("This is the only time it is shown. Send it to them, then close this window.\n");

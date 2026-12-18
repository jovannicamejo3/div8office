-- Create a staff access key from the Supabase SQL Editor (no terminal needed).
--
-- 1. Open a NEW, EMPTY SQL Editor tab (Run only runs highlighted text if any is selected).
-- 2. Replace the three values in capitals. Keep the single quotes around each.
--    YOUR_ACCESS_KEY_PEPPER must be exactly the ACCESS_KEY_PEPPER saved in Vercel.
--    Use letters and numbers only in the pepper (a ' would break this SQL).
-- 3. Run. It returns one row, your_key = D8-XXXX-XXXX-XXXX, shown only once.
--    Send it to the person privately; don't screenshot or paste it in chats.
--
-- Matches hashKey() in src/lib/auth/keys.ts: HMAC-SHA256(pepper, 'd8-key:' || 12 chars), hex.
-- Revoke a key later with:
--   update public.access_keys set revoked_at = now() where key_hint = 'LAST4' and revoked_at is null;

with k as (
  select string_agg(substr('ABCDEFGHJKMNPQRSTVWXYZ23456789',
           1 + get_byte(extensions.gen_random_bytes(1), 0) % 30, 1), '') as chars
  from generate_series(1, 12)
), ins as (
  insert into public.access_keys (name, email, key_hash, key_hint, is_admin)
  select 'FULL NAME', 'EMAIL@EXAMPLE.COM',
         encode(extensions.hmac('d8-key:' || chars, 'YOUR_ACCESS_KEY_PEPPER', 'sha256'), 'hex'),
         right(chars, 4), false
  from k
  returning id
)
select 'D8-' || substr(chars, 1, 4) || '-' || substr(chars, 5, 4) || '-' || substr(chars, 9, 4) as your_key
from k, ins;

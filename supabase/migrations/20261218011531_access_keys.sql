-- Division Eight office portal: access-key sign-in.
-- Staff sign in with an emailed key (D8-XXXX-XXXX-XXXX). Only an HMAC hash of
-- each key is stored. These tables are read and written only by the server
-- with the secret key: RLS is on and there are no policies, so the
-- publishable/anon key cannot touch them.

create table public.access_keys (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(trim(name)) > 0),
  email        text,
  key_hash     text not null unique,          -- HMAC-SHA256(ACCESS_KEY_PEPPER, normalized key), hex
  key_hint     text not null,                 -- last 4 characters, to tell keys apart
  is_admin     boolean not null default false,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);

create table public.portal_sessions (
  id           uuid primary key default gen_random_uuid(),
  key_id       uuid not null references public.access_keys (id) on delete cascade,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  last_seen_at timestamptz not null default now(),
  revoked_at   timestamptz,
  user_agent   text
);

create index portal_sessions_key_id_idx on public.portal_sessions (key_id);

-- Failed sign-ins, for rate limiting by IP.
create table public.sign_in_attempts (
  id         bigint generated always as identity primary key,
  ip         text not null,
  created_at timestamptz not null default now()
);

create index sign_in_attempts_ip_time_idx on public.sign_in_attempts (ip, created_at desc);

alter table public.access_keys      enable row level security;
alter table public.portal_sessions  enable row level security;
alter table public.sign_in_attempts enable row level security;

-- The portal now reads business data on the server with the secret key after
-- checking the session, so the earlier Supabase-Auth staff policies are no
-- longer used by the app. They are left in place (they grant nothing to anon).

-- Division 8: initial schema
-- Companies (GCs, clients, suppliers), contacts, jobs and leads.
-- Access model: only signed-in users listed in public.staff can read or write.

-- ---------------------------------------------------------------------------
-- Staff allowlist
-- ---------------------------------------------------------------------------
create table public.staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  full_name  text,
  created_at timestamptz not null default now()
);

alter table public.staff enable row level security;

-- security definer so policies can call it without recursing through staff's own RLS
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()));
$$;

revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

create policy "staff can read staff"
  on public.staff for select to authenticated
  using ((select public.is_staff()));

-- ---------------------------------------------------------------------------
-- Shared updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Companies
-- ---------------------------------------------------------------------------
create type public.company_type as enum ('gc', 'owner', 'architect', 'supplier', 'other');

create table public.companies (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) > 0),
  type       public.company_type not null default 'gc',
  phone      text,
  email      text,
  website    text,
  address    text,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index companies_name_unique on public.companies (lower(name));

create trigger companies_updated_at before update on public.companies
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Contacts
-- ---------------------------------------------------------------------------
create table public.contacts (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid references public.companies (id) on delete set null,
  full_name   text not null check (length(trim(full_name)) > 0),
  title       text,
  email       text,
  phone       text,
  telegram_chat_id bigint,  -- for the future Telegram job bot
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index contacts_company_id_idx on public.contacts (company_id);

create trigger contacts_updated_at before update on public.contacts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Jobs
-- ---------------------------------------------------------------------------
create type public.job_status as enum (
  'bidding', 'awarded', 'in_progress', 'punch_list', 'complete', 'on_hold', 'lost'
);

create table public.jobs (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) > 0),
  address       text,
  gc_company_id uuid references public.companies (id) on delete set null,
  status        public.job_status not null default 'bidding',
  notes         text,
  created_by    uuid references auth.users (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index jobs_gc_company_id_idx on public.jobs (gc_company_id);
create index jobs_status_idx on public.jobs (status);

create trigger jobs_updated_at before update on public.jobs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Leads (from the future public website, phone calls, referrals)
-- ---------------------------------------------------------------------------
create type public.lead_status as enum ('new', 'contacted', 'quoted', 'won', 'lost');
create type public.lead_source as enum ('website', 'phone', 'email', 'referral', 'other');

create table public.leads (
  id               uuid primary key default gen_random_uuid(),
  full_name        text not null check (length(trim(full_name)) > 0),
  company_name     text,
  email            text,
  phone            text,
  project_address  text,
  message          text,
  source           public.lead_source not null default 'website',
  status           public.lead_status not null default 'new',
  company_id       uuid references public.companies (id) on delete set null,
  converted_job_id uuid references public.jobs (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index leads_status_idx on public.leads (status);

create trigger leads_updated_at before update on public.leads
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row level security: staff only, full access.
-- The public lead form will insert through a server route using the secret key,
-- so no anon policies are needed.
-- ---------------------------------------------------------------------------
alter table public.companies enable row level security;
alter table public.contacts  enable row level security;
alter table public.jobs      enable row level security;
alter table public.leads     enable row level security;

create policy "staff full access" on public.companies for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "staff full access" on public.contacts for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "staff full access" on public.jobs for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "staff full access" on public.leads for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

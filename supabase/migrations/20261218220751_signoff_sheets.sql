-- Sign-off sheets (first portal module).
--
-- Access model (same as the rest of the portal): staff sign in with access keys and
-- every query runs on the server with the secret key after requireSession().
-- GC signing / view-only pages are reached only by hashed, single-purpose tokens.
-- RLS is ON for every table below with NO policies, so the publishable/anon
-- key can read or write nothing.
--
-- Immutability: once a sheet is locked (signed or deemed accepted), triggers
-- refuse any UPDATE/DELETE of the sheet and any change to its issues, marks
-- and signatures. A fix is a new sheet with supersedes_sheet_id pointing back.
-- Event, share and audit tables stay append-only logs.

-- ---------------------------------------------------------------------------
-- Jobs: proposal number and GC contact (jobs table exists already)
-- ---------------------------------------------------------------------------
alter table public.jobs
  add column proposal         text,
  add column gc_contact_name  text,
  add column gc_contact_email text,
  add column gc_contact_phone text;

-- ---------------------------------------------------------------------------
-- Job setup: Building > Floor > Room > Opening (from the CSV import)
-- ---------------------------------------------------------------------------
create table public.buildings (
  id         uuid primary key default gen_random_uuid(),
  job_id     uuid not null references public.jobs (id) on delete cascade,
  name       text not null check (length(trim(name)) > 0),
  sort       int  not null default 0,
  created_at timestamptz not null default now(),
  unique (job_id, name)
);

create table public.floors (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.jobs (id) on delete cascade,
  building_id uuid not null references public.buildings (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),   -- shown as the "area", e.g. "Floor 1", "Ancillary bldg"
  sort        int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (building_id, name)
);

create table public.rooms (
  id         uuid primary key default gen_random_uuid(),
  job_id     uuid not null references public.jobs (id) on delete cascade,
  floor_id   uuid not null references public.floors (id) on delete cascade,
  name       text not null check (length(trim(name)) > 0),
  sort       int  not null default 0,
  created_at timestamptz not null default now(),
  unique (floor_id, name)
);

create table public.openings (
  id         uuid primary key default gen_random_uuid(),
  job_id     uuid not null references public.jobs (id) on delete cascade,
  room_id    uuid not null references public.rooms (id) on delete cascade,
  mark       text not null check (length(trim(mark)) > 0),   -- W-101, SD-202 ...
  type       text,
  size       text,
  model      text,
  noa        text,                                            -- Miami-Dade NOA / FL product approval
  sort       int  not null default 0,
  created_at timestamptz not null default now(),
  unique (job_id, mark)
);

create index floors_job_idx   on public.floors (job_id);
create index rooms_floor_idx  on public.rooms (floor_id);
create index openings_room_idx on public.openings (room_id);

-- Architect plan sheet images, uploaded by the office per job, mapped to rooms.
create table public.plan_sheets (
  id         uuid primary key default gen_random_uuid(),
  job_id     uuid not null references public.jobs (id) on delete cascade,
  label      text not null,                 -- "A-101A First floor, plan A"
  image_path text not null,                 -- object path in the plan-sheets bucket
  width      int,
  height     int,
  sort       int not null default 0,
  created_at timestamptz not null default now()
);

create table public.plan_sheet_rooms (
  plan_sheet_id uuid not null references public.plan_sheets (id) on delete cascade,
  room_id       uuid not null references public.rooms (id) on delete cascade,
  primary key (plan_sheet_id, room_id)
);

-- ---------------------------------------------------------------------------
-- Templates and terms: versioned; a sheet keeps the versions it used
-- ---------------------------------------------------------------------------
create table public.signoff_terms (
  version    int primary key,
  title      text not null,
  clauses    jsonb not null,               -- ["When this sheet is signed, ...", ...]
  is_draft   boolean not null default true, -- attorney review pending
  created_at timestamptz not null default now()
);

create table public.signoff_templates (
  id            uuid primary key default gen_random_uuid(),
  key           text not null,             -- install | completion | materials | punch_closeout | final
  version       int  not null,
  name          text not null,
  definition    jsonb not null,            -- { sections: [...], acknowledgment, showsCompletionBox, checklist: [...] }
  terms_version int  not null references public.signoff_terms (version),
  is_current    boolean not null default true,
  created_at    timestamptz not null default now(),
  unique (key, version)
);

create unique index signoff_templates_one_current on public.signoff_templates (key) where is_current;

-- ---------------------------------------------------------------------------
-- Sheets
-- ---------------------------------------------------------------------------
create type public.sheet_status as enum ('draft', 'sent', 'signed', 'deemed_accepted', 'void');
create type public.sign_method  as enum ('foreman_phone', 'gc_phone', 'email');

create sequence public.sheet_number_seq start 1;

create table public.sheets (
  id                  uuid primary key default gen_random_uuid(),
  number              int  not null unique default nextval('public.sheet_number_seq'),  -- SO-0001
  job_id              uuid not null references public.jobs (id) on delete restrict,
  template_id         uuid not null references public.signoff_templates (id),          -- the exact version used
  terms_version       int  not null references public.signoff_terms (version),
  status              public.sheet_status not null default 'draft',
  sections            jsonb not null default '[]',   -- ordered section keys chosen for this sheet
  area                jsonb not null default '{"floorIds":[],"roomIds":[]}',
  opening_statuses    jsonb not null default '{}',   -- { openingId: "installed" | "punch" | "not_ready" }
  checklist           jsonb not null default '{}',   -- { "0": true, "3": false, ... }
  extra               jsonb not null default '{}',   -- materials received rows, T&M ticket
  notes               text  not null default '',
  method              public.sign_method,
  reason_unsigned     text,
  sent_to             jsonb,                         -- { name, email, phone }
  sent_at             timestamptz,
  deadline_at         date,                          -- deemed accepted on this date
  locked_at           timestamptz,
  pdf_path            text,
  pdf_sha256          text,
  supersedes_sheet_id uuid references public.sheets (id),   -- a fix to a locked sheet
  source_sheet_id     uuid references public.sheets (id),   -- punch sheet created from a dispute
  created_by_key      uuid references public.access_keys (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (locked_at is null or status in ('signed', 'deemed_accepted')),
  check (status not in ('signed', 'deemed_accepted') or (locked_at is not null and pdf_path is not null and pdf_sha256 is not null))
);

create index sheets_job_status_idx on public.sheets (job_id, status);

create type public.issue_problem   as enum ('damaged', 'missing_piece', 'wont_operate', 'other');
create type public.issue_cause     as enum ('our_install', 'other_trade', 'manufacturer', 'not_sure');
create type public.issue_next_step as enum ('repair_on_site', 'order_part', 'replace_unit', 'gc_or_other_trade');

create table public.sheet_issues (
  id          uuid primary key default gen_random_uuid(),
  sheet_id    uuid not null references public.sheets (id) on delete cascade,
  check_index int,                                         -- linked checklist item, null = added by hand
  opening_id  uuid references public.openings (id),        -- null = "Whole area"
  problem     public.issue_problem   not null default 'other',
  cause       public.issue_cause     not null default 'not_sure',
  next_step   public.issue_next_step not null default 'repair_on_site',
  details     text not null default '',
  photos      jsonb not null default '[]',                 -- object paths in the signoff-photos bucket
  created_at  timestamptz not null default now()
);

create index sheet_issues_sheet_idx on public.sheet_issues (sheet_id);

-- Pen marks over the whole sheet, as vector strokes in sheet coordinates.
create table public.sheet_marks (
  sheet_id   uuid primary key references public.sheets (id) on delete cascade,
  strokes    jsonb not null default '[]',   -- [[ [x,y], [x,y], ... ], ...]
  updated_at timestamptz not null default now()
);

create table public.signatures (
  id             uuid primary key default gen_random_uuid(),
  sheet_id       uuid not null references public.sheets (id) on delete cascade,
  signer_name    text not null check (length(trim(signer_name)) > 0),
  signer_role    text not null default 'GC superintendent',
  contact        text,
  method         public.sign_method not null,
  strokes        jsonb not null,            -- signature_pad point groups (vector)
  rooms_accepted jsonb not null default '[]',
  terms_accepted boolean not null check (terms_accepted),
  ip             text,
  user_agent     text,
  signed_at      timestamptz not null default now()
);

create index signatures_sheet_idx on public.signatures (sheet_id);

-- One-time signing links (QR on site, or emailed). Only the SHA-256 of the token is stored.
create table public.sign_links (
  id         uuid primary key default gen_random_uuid(),
  sheet_id   uuid not null references public.sheets (id) on delete cascade,
  token_hash text not null unique,
  channel    text not null check (channel in ('qr', 'email')),
  expires_at timestamptz not null,
  used_at    timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.sheet_events (
  id         bigint generated always as identity primary key,
  sheet_id   uuid not null references public.sheets (id) on delete cascade,
  kind       text not null check (kind in (
               'created', 'sent', 'email_opened', 'link_opened', 'reminder', 'disputed',
               'deemed_accepted', 'signed', 'pdf_emailed', 'voided')),
  detail     jsonb not null default '{}',
  actor      text,
  ip         text,
  user_agent text,
  dedupe_key text unique,                    -- e.g. "reminder:2:<sheet>" so a scheduled run can repeat safely
  created_at timestamptz not null default now()
);

create index sheet_events_sheet_idx on public.sheet_events (sheet_id, created_at);

create table public.sheet_shares (
  id             uuid primary key default gen_random_uuid(),
  sheet_id       uuid not null references public.sheets (id) on delete cascade,
  via            text not null check (via in ('email', 'text')),
  to_address     text not null,
  note           text,
  token_hash     text not null unique,       -- view-only link
  expires_at     timestamptz not null,
  sent_at        timestamptz,
  send_error     text,
  opened_at      timestamptz,
  created_by_key uuid references public.access_keys (id),
  created_at     timestamptz not null default now()
);

create table public.audit_log (
  id         bigint generated always as identity primary key,
  sheet_id   uuid references public.sheets (id) on delete set null,
  action     text not null,
  actor      text,
  detail     jsonb not null default '{}',
  ip         text,
  user_agent text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Lock enforcement
-- ---------------------------------------------------------------------------
create or replace function public.sheets_guard_lock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.locked_at is not null then
      raise exception 'Sheet SO-% is locked and cannot be deleted', lpad(old.number::text, 4, '0') using errcode = 'P0001';
    end if;
    return old;
  end if;
  if old.locked_at is not null then
    raise exception 'Sheet SO-% is locked; make a new sheet linked to it instead', lpad(old.number::text, 4, '0') using errcode = 'P0001';
  end if;
  new.updated_at = now();
  return new;
end;
$$;

create trigger sheets_guard_lock before update or delete on public.sheets
  for each row execute function public.sheets_guard_lock();

-- Issues, marks and signatures can't change once their sheet is locked.
create or replace function public.sheet_children_guard_lock()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  sid uuid := coalesce(new.sheet_id, old.sheet_id);
  locked timestamptz;
begin
  select s.locked_at into locked from public.sheets s where s.id = sid;
  if locked is not null then
    raise exception 'Sheet is locked; its % cannot change', tg_table_name using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger sheet_issues_guard_lock before insert or update or delete on public.sheet_issues
  for each row execute function public.sheet_children_guard_lock();
create trigger sheet_marks_guard_lock before insert or update or delete on public.sheet_marks
  for each row execute function public.sheet_children_guard_lock();
create trigger signatures_guard_lock before insert or update or delete on public.signatures
  for each row execute function public.sheet_children_guard_lock();

-- ---------------------------------------------------------------------------
-- RLS on, no policies: only the server's secret key can touch these.
-- ---------------------------------------------------------------------------
alter table public.buildings         enable row level security;
alter table public.floors            enable row level security;
alter table public.rooms             enable row level security;
alter table public.openings          enable row level security;
alter table public.plan_sheets       enable row level security;
alter table public.plan_sheet_rooms  enable row level security;
alter table public.signoff_terms     enable row level security;
alter table public.signoff_templates enable row level security;
alter table public.sheets            enable row level security;
alter table public.sheet_issues      enable row level security;
alter table public.sheet_marks       enable row level security;
alter table public.signatures        enable row level security;
alter table public.sign_links        enable row level security;
alter table public.sheet_events      enable row level security;
alter table public.sheet_shares      enable row level security;
alter table public.audit_log         enable row level security;

revoke all on sequence public.sheet_number_seq from anon, authenticated;
revoke execute on function public.sheets_guard_lock() from public, anon, authenticated;
revoke execute on function public.sheet_children_guard_lock() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Private storage buckets (Supabase only; skipped where the storage schema is absent)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values
      ('plan-sheets', 'plan-sheets', false),
      ('signoff-photos', 'signoff-photos', false),
      ('signoff-pdfs', 'signoff-pdfs', false)
    on conflict (id) do nothing;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Terms v1 (DRAFT: attorney must review) and the five starter templates v1
-- ---------------------------------------------------------------------------
insert into public.signoff_terms (version, title, is_draft, clauses) values (1,
  'Acceptance and limitation of liability', true,
  jsonb_build_array(
    'When this sheet is signed, the work in the areas listed is accepted as installed and in good condition, except the punch items, listed issues and marks shown. Anything not listed or marked is considered accepted.',
    'Division Eight Windows & Doors is not responsible for damage, defects or problems that appear after this sign-off from causes outside its own work. This includes damage by other trades, the owner or occupants; construction activity, cleaning or alterations; misuse or lack of maintenance; building movement or settlement; water entering through other parts of the building; and storms beyond the product''s rated design pressure.',
    'Any later claim about this work is limited to the written warranty in the contract and the manufacturer''s product warranty. Nothing here limits rights that the law does not allow to be waived.',
    'The person signing confirms they are authorized to accept this work for the general contractor.',
    'If this sheet is emailed for signature and is not signed, or disputed in writing listing specific items, within 5 business days of delivery, the work listed is considered accepted and Division Eight may proceed.'
  ));

with checklist as (
  select jsonb_build_array(
    'Anchors per approved product drawings',
    'Shims and fastener spacing checked',
    'Sealant and backer rod complete',
    'Units operate and lock',
    'Glass and frames free of damage',
    'Area cleaned') as items
),
ack as (
  select
    'By signing, I confirm the openings listed above were installed and inspected as of the date shown, except the punch items, listed issues and marks on this sheet, and I agree to the terms below.' as install,
    'By signing, I confirm the area listed above is complete and accepted as of the date shown, except the punch items, listed issues and marks on this sheet, and I agree to the terms below.' as completion,
    'By signing, I confirm the materials listed above were delivered as of the date shown, except the listed issues and marks on this sheet, and I agree to the terms below.' as materials,
    'By signing, I confirm the punch items listed above were completed as of the date shown, except the listed issues and marks on this sheet, and I agree to the terms below.' as punch,
    'By signing, I confirm the openings listed above are accepted as complete as of the date shown, except the listed issues and marks on this sheet, and I agree to the terms below.' as final
)
insert into public.signoff_templates (key, version, name, terms_version, definition)
select v.key, 1, v.name, 1, v.definition
from checklist, ack, lateral (values
  ('install', 'Installation sign-off',
    jsonb_build_object('sections', jsonb_build_array('openings', 'plan', 'checklist', 'punch'),
      'acknowledgment', ack.install, 'showsCompletionBox', false, 'checklist', checklist.items)),
  ('completion', 'Area completion sign-off',
    jsonb_build_object('sections', jsonb_build_array('openings', 'plan', 'checklist', 'punch', 'photos'),
      'acknowledgment', ack.completion, 'showsCompletionBox', true, 'checklist', checklist.items)),
  ('materials', 'Materials delivered',
    jsonb_build_object('sections', jsonb_build_array('materials', 'photos'),
      'acknowledgment', ack.materials, 'showsCompletionBox', false, 'checklist', checklist.items)),
  ('punch_closeout', 'Punch list close-out',
    jsonb_build_object('sections', jsonb_build_array('punch', 'plan', 'photos'),
      'acknowledgment', ack.punch, 'showsCompletionBox', false, 'checklist', checklist.items)),
  ('final', 'Final acceptance',
    jsonb_build_object('sections', jsonb_build_array('openings'),
      'acknowledgment', ack.final, 'showsCompletionBox', false, 'checklist', checklist.items))
) as v(key, name, definition);

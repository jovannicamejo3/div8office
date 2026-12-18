-- Job scheduling for the home screen calendar and the Jobs list.
-- A job is on site from start_date to end_date (inclusive); crew is free text
-- (e.g. "Install crew A" or names). All optional: jobs without dates simply
-- don't appear on the calendar.

alter table public.jobs
  add column start_date date,
  add column end_date   date,
  add column crew       text,
  add constraint jobs_dates_in_order check (end_date is null or start_date is null or end_date >= start_date);

create index jobs_start_date_idx on public.jobs (start_date);

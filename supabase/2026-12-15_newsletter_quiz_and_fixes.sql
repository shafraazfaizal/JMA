-- ============================================================================
-- JMA UK — Migration 2026-12-15
-- Newsletter Quiz + live bug fixes (project reference numbers, private uploads)
--
-- SAFE TO RUN BEFORE THE NEW CODE IS DEPLOYED:
--   Everything here is ADDITIVE. No existing table, column or policy is
--   changed or dropped, so the code currently on main keeps working exactly
--   as it does today. Safe to run more than once (idempotent).
--
-- Run the whole script in the Supabase SQL Editor, then run the CHECKS
-- block at the bottom to confirm everything landed.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- PART 1 — NEWSLETTER QUIZ TABLES
-- ----------------------------------------------------------------------------

create table if not exists public.newsletter_quizzes (
    id                uuid primary key default gen_random_uuid(),
    title             text not null,
    issue_label       text not null,
    next_issue_label  text not null,
    slug              text not null unique
                      check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    intro             text,
    opens_at          timestamptz not null,
    closes_at         timestamptz not null,
    is_published      boolean not null default false,
    reveal_answers    boolean not null default false,
    created_at        timestamptz not null default now(),
    updated_at        timestamptz not null default now(),
    constraint newsletter_quizzes_window_check check (closes_at > opens_at)
);

create table if not exists public.newsletter_quiz_questions (
    id             uuid primary key default gen_random_uuid(),
    quiz_id        uuid not null references public.newsletter_quizzes(id) on delete cascade,
    position       integer not null default 0,
    question       text not null,
    options        jsonb not null,
    correct_index  integer not null,
    explanation    text,
    created_at     timestamptz not null default now(),
    constraint nqq_options_is_array  check (jsonb_typeof(options) = 'array'),
    constraint nqq_options_count     check (jsonb_array_length(options) between 2 and 5),
    constraint nqq_correct_in_range  check (correct_index >= 0 and correct_index < jsonb_array_length(options))
);

create index if not exists nqq_quiz_position_idx
    on public.newsletter_quiz_questions (quiz_id, position);

create table if not exists public.newsletter_quiz_submissions (
    id                uuid primary key default gen_random_uuid(),
    quiz_id           uuid not null references public.newsletter_quizzes(id) on delete cascade,
    full_name         text not null,
    email             text not null,
    -- Always lower-cased with ALL whitespace stripped, computed by the database
    -- itself, so the one-entry-per-email rule can never be bypassed by "Ali@X.com ".
    email_normalised  text generated always as (lower(regexp_replace(email, '\s', '', 'g'))) stored,
    phone             text,
    answers           jsonb not null default '{}'::jsonb,  -- { "<question_id>": <original option index> }
    score             integer not null,
    total             integer not null,
    name_consent      boolean not null default false,
    ip_hash           text,
    submitted_at      timestamptz not null default now(),
    constraint nqs_one_per_email unique (quiz_id, email_normalised)
);

create index if not exists nqs_quiz_submitted_idx
    on public.newsletter_quiz_submissions (quiz_id, submitted_at desc);

create index if not exists nqs_ip_rate_idx
    on public.newsletter_quiz_submissions (ip_hash, submitted_at desc);


-- ----------------------------------------------------------------------------
-- PART 2 — NEWSLETTER QUIZ RLS
--   anon:          SELECT published quizzes only. No access to questions or
--                  submissions — the server loads questions with the service
--                  role (stripping correct_index) and inserts submissions itself.
--   authenticated: full access to all three tables, INCLUDING DELETE.
-- ----------------------------------------------------------------------------

alter table public.newsletter_quizzes          enable row level security;
alter table public.newsletter_quiz_questions   enable row level security;
alter table public.newsletter_quiz_submissions enable row level security;

drop policy if exists "Public read published newsletter quizzes" on public.newsletter_quizzes;
create policy "Public read published newsletter quizzes"
    on public.newsletter_quizzes for select
    to anon
    using (is_published = true);

drop policy if exists "Admin manage newsletter quizzes" on public.newsletter_quizzes;
create policy "Admin manage newsletter quizzes"
    on public.newsletter_quizzes for all
    to authenticated
    using (true) with check (true);

drop policy if exists "Admin manage newsletter quiz questions" on public.newsletter_quiz_questions;
create policy "Admin manage newsletter quiz questions"
    on public.newsletter_quiz_questions for all
    to authenticated
    using (true) with check (true);

drop policy if exists "Admin manage newsletter quiz submissions" on public.newsletter_quiz_submissions;
create policy "Admin manage newsletter quiz submissions"
    on public.newsletter_quiz_submissions for all
    to authenticated
    using (true) with check (true);


-- ----------------------------------------------------------------------------
-- PART 3 — FIX: PROJECT REQUEST REFERENCE NUMBERS
--   Bug: the website counted rows with the anon key, but RLS hides
--   project_requests from anon, so the count was always 0 and every
--   request got JMA-YYYY-001.
--   Fix: a per-year counter that is incremented atomically (no duplicates even
--   if two people submit at the same second). Only this function can touch it.
-- ----------------------------------------------------------------------------

create table if not exists public.project_reference_counters (
    year         integer primary key,
    last_number  integer not null default 0
);

alter table public.project_reference_counters enable row level security;
-- (No policies on purpose: nobody can read/write it directly. Only the
--  SECURITY DEFINER function below touches it.)

-- Seed the counter for the current year so new numbers continue AFTER
-- whatever already exists (uses the higher of: rows this year, highest number used).
insert into public.project_reference_counters (year, last_number)
select
    extract(year from (now() at time zone 'Europe/London'))::int,
    greatest(
        (select count(*) from public.project_requests
          where extract(year from (created_at at time zone 'Europe/London'))
              = extract(year from (now() at time zone 'Europe/London'))),
        coalesce((select max((substring(reference_number from '^JMA-\d{4}-(\d+)$'))::int)
                    from public.project_requests
                   where reference_number ~ ('^JMA-' || extract(year from (now() at time zone 'Europe/London'))::int || '-\d+$')), 0)
    )
on conflict (year) do nothing;

create or replace function public.next_project_reference()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
    y int := extract(year from (now() at time zone 'Europe/London'))::int;
    n int;
begin
    insert into public.project_reference_counters (year, last_number)
    values (y, 1)
    on conflict (year)
    do update set last_number = public.project_reference_counters.last_number + 1
    returning last_number into n;

    return 'JMA-' || y || '-' || lpad(n::text, 3, '0');
end;
$$;

revoke all on function public.next_project_reference() from public;
grant execute on function public.next_project_reference() to anon, authenticated;


-- ----------------------------------------------------------------------------
-- PART 4 — FIX: PRIVATE BUCKET FOR DONATION RECEIPTS & PROJECT DOCUMENTS
--   Bug: bank receipts and project documents were stored in the PUBLIC
--   "media" bucket — anyone with the link could open them.
--   Fix: new uploads go to this PRIVATE bucket. The website uploads with the
--   service role on the server, and admins view files through a signed,
--   short-lived link after logging in. No storage policies are needed.
--   (Existing files in "media" are not touched by this script.)
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('private-uploads', 'private-uploads', false, 10485760)  -- 10 MB
on conflict (id) do update set public = false;


-- ============================================================================
-- CHECKS — run after the script. Expected results in the comments.
-- ============================================================================

-- 1) Three quiz tables, RLS on (expect 3 rows, all rowsecurity = true)
select tablename, rowsecurity
from pg_tables
where schemaname = 'public' and tablename like 'newsletter_quiz%';

-- 2) Policies (expect 4 rows: 1 anon SELECT + 3 authenticated ALL)
select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename like 'newsletter_quiz%'
order by tablename;

-- 3) Counter seeded (expect a row for the current year)
select * from public.project_reference_counters;

-- 4) Private bucket (expect public = false)
select id, public from storage.buckets where id = 'private-uploads';

-- NOTE: do NOT call next_project_reference() to "test" it — each call uses up
-- a reference number. The website will call it on the next real submission.

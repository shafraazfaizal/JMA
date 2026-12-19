-- ============================================================================
-- JMA UK — Migration 2026-12-19: security sweep
-- ADDITIVE ONLY. Safe to run before the new code is deployed, and safe to
-- run twice.
-- ============================================================================

-- Per-IP rate limiting for forms that don't store their own rows (contact form).
-- Only the website's server (service role) touches it: RLS on, no policies.
-- Stores a salted HASH of the IP, never the IP itself.
create table if not exists public.form_rate_limits (
    id          bigint generated always as identity primary key,
    form        text not null,
    ip_hash     text not null,
    created_at  timestamptz not null default now()
);

create index if not exists form_rate_limits_lookup_idx
    on public.form_rate_limits (form, ip_hash, created_at desc);

alter table public.form_rate_limits enable row level security;

-- CHECK (expect: form_rate_limits | true, and 0 policies)
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename = 'form_rate_limits';

select count(*) as policies from pg_policies
where schemaname = 'public' and tablename = 'form_rate_limits';

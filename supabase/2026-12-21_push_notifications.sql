-- ============================================================================
-- JMA UK — Push notifications
-- Run ONCE in the Supabase SQL Editor BEFORE deploying the code.
-- Safe to re-run.
-- ============================================================================

-- 1. Devices that opted in to notifications.
--    Only the server (service role) can read or write this table — no public
--    access at all, because an endpoint + keys is what lets you message a device.
create table if not exists public.push_subscriptions (
    id              uuid primary key default gen_random_uuid(),
    endpoint        text not null unique,
    p256dh          text not null,
    auth            text not null,
    -- which kinds of notification this device wants
    topics          text[] not null default array['campaigns', 'events', 'news']::text[],
    platform        text,               -- "ios", "android", "desktop" (for the admin counts)
    failure_count   integer not null default 0,
    last_sent_at    timestamptz,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);

create index if not exists push_subscriptions_topics_idx on public.push_subscriptions using gin (topics);

alter table public.push_subscriptions enable row level security;
-- (No policies on purpose: anon and logged-in users get nothing; the server uses the service role.)

-- 2. Log of every notification sent (admin history + stops the same item being
--    announced twice).
create table if not exists public.push_notifications (
    id              uuid primary key default gen_random_uuid(),
    title           text not null,
    body            text not null,
    url             text not null default '/',
    topic           text not null,      -- campaigns | events | news | everyone
    source_type     text,               -- campaign | event | news | manual
    source_id       text,
    sent_count      integer not null default 0,
    failed_count    integer not null default 0,
    removed_count   integer not null default 0,
    status          text not null default 'sending',   -- sending | sent | failed | skipped
    created_by      text,
    created_at      timestamptz not null default now()
);

create unique index if not exists push_notifications_source_once
    on public.push_notifications (source_type, source_id)
    where source_id is not null;
create index if not exists push_notifications_created_idx on public.push_notifications (created_at desc);

alter table public.push_notifications enable row level security;

-- Logged-in admins can read the history (writes go through the server only).
do $$
begin
    if not exists (
        select 1 from pg_policies
        where schemaname = 'public' and tablename = 'push_notifications'
          and policyname = 'Authenticated users can read push notifications'
    ) then
        create policy "Authenticated users can read push notifications"
            on public.push_notifications for select
            to authenticated
            using (true);
    end if;
end $$;

-- 3. Quick check — should list both tables with RLS on:
select tablename, rowsecurity
from pg_tables
where schemaname = 'public' and tablename in ('push_subscriptions', 'push_notifications')
order by tablename;

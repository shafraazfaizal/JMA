-- ============================================================================
-- JMA UK — Admin donations page
-- Run ONCE in the Supabase SQL Editor BEFORE deploying the code.
-- Safe to re-run (every step checks whether it has already been done).
-- ============================================================================

-- 1. New columns
--    campaign_id  → which campaign the donation was for (stays correct even if
--                   the campaign is renamed; becomes empty if it's deleted)
--    verified_at  → when an admin marked it verified
--    verified_by  → which admin (email) verified it
alter table public.donations
    add column if not exists campaign_id uuid references public.campaigns(id) on delete set null,
    add column if not exists verified_at timestamptz,
    add column if not exists verified_by text;

-- 2. Indexes for the admin list (newest first, filter by status / campaign)
create index if not exists donations_created_at_idx on public.donations (created_at desc);
create index if not exists donations_status_idx     on public.donations (status);
create index if not exists donations_campaign_idx   on public.donations (campaign_id);

-- 3. Allowed status values: pending_verification, verified, rejected.
--    "not valid" = checked for every NEW or UPDATED row, existing rows are left alone,
--    so this can never fail because of old data.
do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conname = 'donations_status_allowed'
          and conrelid = 'public.donations'::regclass
    ) then
        alter table public.donations
            add constraint donations_status_allowed
            check (status in ('pending_verification', 'verified', 'rejected')) not valid;
    end if;
end $$;

-- 4. Quick check — you should see the three new columns listed:
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'donations'
  and column_name in ('campaign_id', 'verified_at', 'verified_by')
order by column_name;

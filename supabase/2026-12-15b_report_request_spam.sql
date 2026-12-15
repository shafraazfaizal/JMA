-- ============================================================================
-- JMA UK — Migration 2026-12-15b: report request spam
-- PART 1 is additive and safe to run any time (also safe to run twice).
-- PART 2 = clean-up: run the PREVIEW first, read it, THEN run the DELETE.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- PART 1 — rate-limit support (hashed IP, never the raw IP)
-- ----------------------------------------------------------------------------

alter table public.report_requests add column if not exists ip_hash text;

create index if not exists report_requests_ip_rate_idx
    on public.report_requests (ip_hash, created_at desc);


-- ----------------------------------------------------------------------------
-- PART 2 — clean-up of the existing spam
-- The spam bot puts a random mixed-case string in "organisation", e.g.
-- "XjeYcbaXIVQTXXbWbHY". Rule: organisation is one long word (10+ chars,
-- no spaces) with 3+ lower->UPPER flips, OR 12+ letters with 4+ capitals.
-- Only PENDING requests are touched.
-- ----------------------------------------------------------------------------

-- 2a) PREVIEW — how many would be deleted?
select count(*) as spam_rows
from public.report_requests
where status = 'pending'
  and organisation is not null
  and organisation !~ '\s'
  and (
        (length(organisation) >= 10 and regexp_count(organisation, '[a-z][A-Z]') >= 3)
     or (organisation ~ '^[A-Za-z]{12,}$' and organisation ~ '[a-z]' and regexp_count(organisation, '[A-Z]') >= 4)
  );

-- 2b) PREVIEW — eyeball them (look for any real person in this list!)
select name, email, organisation, report_year, created_at
from public.report_requests
where status = 'pending'
  and organisation is not null
  and organisation !~ '\s'
  and (
        (length(organisation) >= 10 and regexp_count(organisation, '[a-z][A-Z]') >= 3)
     or (organisation ~ '^[A-Za-z]{12,}$' and organisation ~ '[a-z]' and regexp_count(organisation, '[A-Z]') >= 4)
  )
order by created_at desc;

-- 2c) What's LEFT after the clean-up (these are kept — check they look real)
select name, email, organisation, report_year, created_at
from public.report_requests
where not (
        status = 'pending'
    and organisation is not null
    and organisation !~ '\s'
    and (
          (length(organisation) >= 10 and regexp_count(organisation, '[a-z][A-Z]') >= 3)
       or (organisation ~ '^[A-Za-z]{12,}$' and organisation ~ '[a-z]' and regexp_count(organisation, '[A-Z]') >= 4)
    )
)
order by created_at desc;

-- 2d) DELETE — only after checking 2b and 2c. Remove the "--" from the 9 lines below and run them on their own.
-- delete from public.report_requests
-- where status = 'pending'
--   and organisation is not null
--   and organisation !~ '\s'
--   and (
--         (length(organisation) >= 10 and regexp_count(organisation, '[a-z][A-Z]') >= 3)
--      or (organisation ~ '^[A-Za-z]{12,}$' and organisation ~ '[a-z]' and regexp_count(organisation, '[A-Z]') >= 4)
--   )
-- ;

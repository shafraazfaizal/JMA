-- ============================================================================
-- JMA UK — Migration 2026-12-18: homepage promo for the Newsletter Quiz
-- ADDITIVE ONLY. Safe to run before the new code is deployed, and safe to
-- run twice. Existing quizzes get show_homepage_promo = true.
-- ============================================================================

alter table public.newsletter_quizzes
    add column if not exists show_homepage_promo boolean not null default true;

-- CHECK (expect one row: show_homepage_promo | boolean | NO | true)
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'newsletter_quizzes'
  and column_name = 'show_homepage_promo';

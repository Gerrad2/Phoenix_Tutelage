-- ============================================================
-- 20261204000027_open_communities_all_ages.sql
-- Removes the under-18 limits on public groups and profile visibility.
-- Minimum age 13 stays. Legal sign-off is required before launch.
-- Runs after 20261204000026_fix_erasure_citext.sql.
-- Not yet tested.
-- ============================================================

begin;

-- 1. Public groups: open to every age (13 and over)
create or replace function private.guard_group_age()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  return new;
end $$;

-- 2. Group profile visibility: open to every age (13 and over)
create or replace function private.guard_consent_age()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  return new;
end $$;

commit;
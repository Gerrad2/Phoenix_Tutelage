-- ============================================================
-- 20261204000024_date_of_birth_age_rules.sql
-- Date of birth, minimum age 14, age-band rules.
-- Runs after 20261204000023_attach_posts_member_guard.sql.
-- Not yet tested.
-- ============================================================

begin;

-- 1. Date of birth on profiles (restricted data; backend-only, as before)
alter table public.user_profiles
  add column date_of_birth date;

-- 2. Age in whole years, using the Lagos calendar date
create or replace function private.auth_age_years(p_dob date)
returns integer language sql stable set search_path = '' as $$
  select date_part('year', age((now() at time zone 'Africa/Lagos')::date, p_dob))::integer
$$;

-- 3. Age band: 'under_14' is refused at signup; 'under_18' gets private-only rules
create or replace function private.auth_age_band(p_user uuid)
returns text language sql stable set search_path = '' as $$
  select case
    when up.date_of_birth is null then 'unknown'
    when private.auth_age_years(up.date_of_birth) < 14 then 'under_14'
    when private.auth_age_years(up.date_of_birth) < 18 then 'under_18'
    else 'adult'
  end
  from public.user_profiles up where up.user_id = p_user
$$;

revoke all on function private.auth_age_band(uuid) from public;

-- 4. Profiles: date of birth required on new profiles, never in the future, never under 14
create or replace function private.guard_profile_dob()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.date_of_birth is null then
    if tg_op = 'INSERT' then
      raise exception 'date of birth is required' using errcode = '23514';
    end if;
    return new;
  end if;
  if new.date_of_birth > (now() at time zone 'Africa/Lagos')::date then
    raise exception 'date of birth cannot be in the future' using errcode = '23514';
  end if;
  if private.auth_age_years(new.date_of_birth) < 14 then
    raise exception 'students must be at least 14 years old' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger user_profiles_dob_guard
  before insert or update of date_of_birth on public.user_profiles
  for each row execute function private.guard_profile_dob();

-- 5. Under-18 students can only create private study groups
create or replace function private.guard_group_age()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.visibility = 'public' and private.auth_age_band(new.created_by) = 'under_18' then
    raise exception 'students under 18 can only create private groups' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger study_groups_age_guard
  before insert or update of visibility on public.study_groups
  for each row execute function private.guard_group_age();

-- 6. Under-18 students cannot turn on group profile visibility
create or replace function private.guard_consent_age()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.granted and new.category = 'group_profile_visibility'
     and private.auth_age_band(new.user_id) = 'under_18' then
    raise exception 'group profile visibility is not available under 18' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger consent_events_age_guard
  before insert on public.consent_events
  for each row execute function private.guard_consent_age();

commit;
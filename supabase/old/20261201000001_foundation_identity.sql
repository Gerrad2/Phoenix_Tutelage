-- Foundation and identity. Supabase-native. Review before applying.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;

create type public.exam_board as enum ('jamb', 'waec');
create type public.app_role as enum ('student','tutor','moderator','administrator','security_admin','super_admin','main_admin');
create type public.content_status as enum ('draft','submitted','under_review','revision_requested','rejected','approved','published','retired');
create type public.attempt_status as enum ('in_progress','submitted','timed_out');
create type public.moderation_state as enum ('visible','hidden','removed');
create type public.sanction_scope as enum ('community','account');
create type public.file_scan_status as enum ('pending','clean','infected','failed');

-- Generic helpers ------------------------------------------------------------
create function private.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create function private.reject_mutation() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'table is append-only' using errcode = '42501'; end $$;

create function private.current_aal2() returns boolean language sql stable set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
$$;

-- Audit (append-only). Denied attempts are written by the API layer after the failed call,
-- because a raised exception rolls back any audit row written in the same transaction.
create table public.audit_events (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,
  action text not null,
  resource_type text not null,
  resource_id text,
  outcome text not null check (outcome in ('allowed','denied','success','failed')),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object')
);
create trigger audit_events_append_only before update or delete on public.audit_events
  for each row execute function private.reject_mutation();

create function private.audit(p_action text, p_type text, p_id text, p_outcome text, p_meta jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_events(actor_id, action, resource_type, resource_id, outcome, metadata)
  values ((select auth.uid()), p_action, p_type, p_id, p_outcome, coalesce(p_meta, '{}'::jsonb))
$$;

-- Profiles and academic preferences --------------------------------------------
create table public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  timezone text not null default 'Africa/Lagos',
  locale text not null default 'en' check (locale in ('en')),
  theme text not null default 'system' check (theme in ('system','light','dark')),
  dashboard_preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(dashboard_preferences) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger user_profiles_touch before update on public.user_profiles
  for each row execute function private.touch_updated_at();

create table public.student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  exam_track text not null check (exam_track in ('jamb','waec','jamb_and_waec')),
  exam_year smallint check (exam_year between 2000 and 2100),
  jamb_target_score smallint check (jamb_target_score between 0 and 400), -- JAMB UTME total is out of 400; WAEC target format still to confirm
  onboarding_completed_at timestamptz,
  updated_at timestamptz not null default now()
);
create trigger student_profiles_touch before update on public.student_profiles
  for each row execute function private.touch_updated_at();

-- Roles and permissions --------------------------------------------------------
create table public.role_permissions (
  role public.app_role not null,
  permission text not null check (permission ~ '^[a-z_]+$'),
  requires_mfa boolean not null default true,
  primary key (role, permission)
);
create trigger role_permissions_no_change after insert or update or delete on public.role_permissions
  for each row execute function private.reject_mutation();

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  primary key (user_id, role),
  check (expires_at is null or expires_at > granted_at),
  check (revoked_at is null or revoked_at >= granted_at)
);

create table public.role_change_requests (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid not null references auth.users(id) on delete cascade,
  requested_role public.app_role not null,
  action text not null check (action in ('grant','revoke')),
  requested_by uuid not null references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) <= 2000),
  check (decided_by is null or decided_by <> requested_by),
  check ((status = 'pending') = (decided_at is null))
);
create unique index role_change_one_pending on public.role_change_requests(target_user_id, requested_role, action)
  where status = 'pending';

-- Tutor applications and sanctions ----------------------------------------------
create table public.tutor_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references auth.users(id) on delete cascade,
  subject_ids uuid[] not null default '{}',
  qualifications jsonb not null default '[]'::jsonb check (jsonb_typeof(qualifications) = 'array'),
  status text not null default 'pending' check (status in ('pending','approved','rejected','withdrawn')),
  submitted_at timestamptz not null default now(),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) <= 2000),
  check (decided_by is null or decided_by <> applicant_id),
  check ((status = 'pending') = (decided_at is null))
);
create unique index tutor_one_pending on public.tutor_applications(applicant_id) where status = 'pending';

create table public.sanctions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope public.sanction_scope not null,
  reason text not null check (char_length(reason) between 1 and 2000),
  issued_by uuid not null references auth.users(id) on delete restrict,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (issued_by <> user_id),
  check (ends_at is null or ends_at > starts_at),
  check ((revoked_by is null) = (revoked_at is null))
);

-- Helpers that read the tables above ------------------------------------------
create function private.holds_role(p_user uuid, p_role public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles ur
    where ur.user_id = p_user and ur.role = p_role and ur.revoked_at is null
      and (ur.expires_at is null or ur.expires_at > now()))
$$;

create function private.can(p_permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles ur
    join public.role_permissions rp on rp.role = ur.role
    where ur.user_id = (select auth.uid()) and rp.permission = p_permission
      and ur.revoked_at is null and (ur.expires_at is null or ur.expires_at > now())
      and (not rp.requires_mfa or private.current_aal2()))
$$;

create function private.is_sanctioned(p_user uuid, p_scope public.sanction_scope) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sanctions s
    where s.user_id = p_user and s.scope = p_scope and s.revoked_at is null
      and s.starts_at <= now() and (s.ends_at is null or s.ends_at > now()))
$$;

-- Progression: moderator needs tutor, administrator needs moderator, super admin needs administrator.
-- Tutor status comes only from an approved application. Main admin is bootstrapped by the owner, never granted here.
create function private.role_path_allowed(p_target uuid, p_role public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_role
    when 'moderator' then private.holds_role(p_target, 'tutor')
    when 'administrator' then private.holds_role(p_target, 'moderator')
    when 'super_admin' then private.holds_role(p_target, 'administrator')
    when 'security_admin' then true  -- ASSUMPTION: no prerequisite; confirm with owner
    else false
  end
$$;

-- Permission seed. Owner-approved roles only. Assumptions flagged in the notes.
insert into public.role_permissions(role, permission, requires_mfa) values
  ('moderator','moderate_community',false),
  ('moderator','suspend_community',false),
  ('moderator','review_content',false),
  ('administrator','moderate_community',true),
  ('administrator','suspend_community',true),
  ('administrator','suspend_account',true),
  ('administrator','review_content',true),
  ('administrator','publish_content',true),
  ('administrator','approve_tutor_applications',true),
  ('administrator','manage_academic',true),
  ('administrator','manage_battles',true),
  ('super_admin','request_role_change',true),
  ('super_admin','approve_competition_types',true),
  ('super_admin','manage_ai_config',true),
  ('super_admin','view_audit',true),
  ('main_admin','request_role_change',true),
  ('main_admin','decide_role_change',true),
  ('main_admin','approve_competition_types',true),
  ('main_admin','manage_security',true),
  ('main_admin','view_audit',true),
  ('security_admin','manage_security',true),
  ('security_admin','view_audit',true);

-- Accounts get a profile and the student role. Metadata cannot set any role.
create function private.handle_new_auth_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  v_name := left(btrim(regexp_replace(coalesce(new.raw_user_meta_data ->> 'display_name', 'Student'),
                                      '[^[:alnum:] .''-]', '', 'g')), 80);
  if char_length(v_name) = 0 then v_name := 'Student'; end if;
  insert into public.user_profiles(user_id, display_name) values (new.id, v_name);
  insert into public.user_roles(user_id, role) values (new.id, 'student');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- Role change workflow -------------------------------------------------------------
create function public.request_role_change(p_target uuid, p_role public.app_role, p_action text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not private.can('request_role_change') then raise exception 'not authorised' using errcode = '42501'; end if;
  if p_role in ('student','tutor','main_admin') then raise exception 'this role is not changed here' using errcode = '42501'; end if;
  if p_action not in ('grant','revoke') then raise exception 'invalid action' using errcode = '22023'; end if;
  if p_target = (select auth.uid()) then raise exception 'self-service role change is not allowed' using errcode = '42501'; end if;
  if p_action = 'grant' and not private.role_path_allowed(p_target, p_role) then
    raise exception 'role progression rule not met' using errcode = '42501';
  end if;
  insert into public.role_change_requests(target_user_id, requested_role, action, requested_by)
  values (p_target, p_role, p_action, (select auth.uid())) returning id into v_id;
  perform private.audit('role_change_requested', 'role_change_requests', v_id::text, 'success',
    jsonb_build_object('role', p_role, 'action', p_action));
  return v_id;
end $$;

create function public.decide_role_change(p_request uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.role_change_requests%rowtype;
begin
  if not private.can('decide_role_change') then raise exception 'not authorised' using errcode = '42501'; end if;
  select * into r from public.role_change_requests where id = p_request for update;
  if not found or r.status <> 'pending' then raise exception 'request is not pending' using errcode = 'P0002'; end if;
  if r.requested_by = (select auth.uid()) then raise exception 'two-person rule: requester cannot decide' using errcode = '42501'; end if;

  if p_approve then
    if r.action = 'grant' then
      if not private.role_path_allowed(r.target_user_id, r.requested_role) then
        raise exception 'role progression rule not met' using errcode = '42501';
      end if;
      insert into public.user_roles(user_id, role, granted_by) values (r.target_user_id, r.requested_role, r.requested_by)
        on conflict (user_id, role) do update
          set granted_by = excluded.granted_by, granted_at = now(), revoked_at = null, revoked_by = null;
    else
      update public.user_roles set revoked_at = now(), revoked_by = (select auth.uid())
        where user_id = r.target_user_id and role = r.requested_role and revoked_at is null;
    end if;
  end if;

  update public.role_change_requests
    set status = case when p_approve then 'approved' else 'rejected' end,
        decided_by = (select auth.uid()), decided_at = now(), decision_note = p_note
    where id = p_request;
  perform private.audit('role_change_decided', 'role_change_requests', p_request::text,
    case when p_approve then 'success' else 'denied' end, jsonb_build_object('role', r.requested_role));
end $$;

-- Tutor applications: approval is the only route to the tutor role -----------------
create function public.submit_tutor_application(p_subject_ids uuid[], p_qualifications jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'sign-in required' using errcode = '42501'; end if;
  if private.is_sanctioned((select auth.uid()), 'account') then raise exception 'account restricted' using errcode = '42501'; end if;
  insert into public.tutor_applications(applicant_id, subject_ids, qualifications)
  values ((select auth.uid()), coalesce(p_subject_ids, '{}'), coalesce(p_qualifications, '[]'::jsonb))
  returning id into v_id;
  return v_id;
end $$;

create function public.decide_tutor_application(p_application uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.tutor_applications%rowtype;
begin
  if not private.can('approve_tutor_applications') then raise exception 'not authorised' using errcode = '42501'; end if;
  select * into a from public.tutor_applications where id = p_application for update;
  if not found or a.status <> 'pending' then raise exception 'application is not pending' using errcode = 'P0002'; end if;
  if a.applicant_id = (select auth.uid()) then raise exception 'cannot decide own application' using errcode = '42501'; end if;

  update public.tutor_applications
    set status = case when p_approve then 'approved' else 'rejected' end,
        decided_by = (select auth.uid()), decided_at = now(), decision_note = p_note
    where id = p_application;
  if p_approve then
    insert into public.user_roles(user_id, role, granted_by) values (a.applicant_id, 'tutor', (select auth.uid()))
      on conflict (user_id, role) do update set granted_by = excluded.granted_by, granted_at = now(), revoked_at = null, revoked_by = null;
  end if;
  perform private.audit('tutor_application_decided', 'tutor_applications', p_application::text,
    case when p_approve then 'success' else 'denied' end);
end $$;

-- Sanctions -----------------------------------------------------------------------
create function public.issue_sanction(p_user uuid, p_scope public.sanction_scope, p_reason text, p_duration interval)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_perm text := case p_scope when 'account' then 'suspend_account' else 'suspend_community' end;
begin
  if not private.can(v_perm) then raise exception 'not authorised' using errcode = '42501'; end if;
  if p_user = (select auth.uid()) then raise exception 'cannot sanction yourself' using errcode = '42501'; end if;
  if exists (select 1 from public.user_roles ur where ur.user_id = p_user and ur.revoked_at is null
             and ur.role in ('administrator','security_admin','super_admin','main_admin')) then
    raise exception 'staff accounts are handled through role management' using errcode = '42501';
  end if;
  if p_duration is null or p_duration <= interval '0 seconds' then raise exception 'duration must be positive' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || p_scope::text, 0));
  if private.is_sanctioned(p_user, p_scope) then raise exception 'an active sanction already exists' using errcode = '23505'; end if;
  insert into public.sanctions(user_id, scope, reason, issued_by, ends_at)
  values (p_user, p_scope, p_reason, (select auth.uid()), now() + p_duration) returning id into v_id;
  perform private.audit('sanction_issued', 'sanctions', v_id::text, 'success', jsonb_build_object('scope', p_scope));
  return v_id;
end $$;

create function public.revoke_sanction(p_sanction uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare s public.sanctions%rowtype;
begin
  select * into s from public.sanctions where id = p_sanction for update;
  if not found or s.revoked_at is not null then return false; end if;
  if not private.can(case s.scope when 'account' then 'suspend_account' else 'suspend_community' end) then
    raise exception 'not authorised' using errcode = '42501';
  end if;
  update public.sanctions set revoked_by = (select auth.uid()), revoked_at = now() where id = p_sanction;
  perform private.audit('sanction_revoked', 'sanctions', p_sanction::text, 'success');
  return true;
end $$;

-- Row level security and grants -------------------------------------------------
alter table public.audit_events enable row level security;
alter table public.user_profiles enable row level security;
alter table public.student_profiles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_roles enable row level security;
alter table public.role_change_requests enable row level security;
alter table public.tutor_applications enable row level security;
alter table public.sanctions enable row level security;

grant select, update (display_name, timezone, locale, theme, dashboard_preferences) on public.user_profiles to authenticated;
create policy profile_own_read on public.user_profiles for select to authenticated using (user_id = (select auth.uid()));
create policy profile_own_update on public.user_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.student_profiles to authenticated;
create policy student_profile_own on public.student_profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.user_roles to authenticated;
create policy user_roles_own_read on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

grant select on public.role_change_requests to authenticated;
create policy role_requests_read on public.role_change_requests for select to authenticated
  using (requested_by = (select auth.uid()) or target_user_id = (select auth.uid()) or private.can('decide_role_change'));

grant select on public.tutor_applications to authenticated;
create policy tutor_applications_read on public.tutor_applications for select to authenticated
  using (applicant_id = (select auth.uid()) or private.can('approve_tutor_applications'));

grant select on public.sanctions to authenticated;
create policy sanctions_read on public.sanctions for select to authenticated
  using (user_id = (select auth.uid()) or private.can('suspend_community') or private.can('suspend_account') or private.can('view_audit'));

grant select on public.audit_events to authenticated;
create policy audit_read on public.audit_events for select to authenticated using (private.can('view_audit'));

grant execute on function public.request_role_change(uuid, public.app_role, text) to authenticated;
grant execute on function public.decide_role_change(uuid, boolean, text) to authenticated;
grant execute on function public.submit_tutor_application(uuid[], jsonb) to authenticated;
grant execute on function public.decide_tutor_application(uuid, boolean, text) to authenticated;
grant execute on function public.issue_sanction(uuid, public.sanction_scope, text, interval) to authenticated;
grant execute on function public.revoke_sanction(uuid) to authenticated;
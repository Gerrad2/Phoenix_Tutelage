-- ============================================================
-- 20261204000006_tutor_applications.sql
-- Tutor applications, tutor profiles, approved subjects,
-- and the decision function that grants the tutor role.
-- Runs after 20261204000005_content_review.sql.
-- Only auth_decide_tutor_application() approves or rejects.
-- Not yet tested.
-- ============================================================

begin;

-- 1. Applications (history is kept; nothing is deleted)
create table public.tutor_applications (
  id             uuid primary key default gen_random_uuid(),
  applicant_id   uuid not null
                 references public.auth_users(id) on delete restrict,
  qualifications text not null
                 check (char_length(btrim(qualifications)) between 1 and 2000),
  status         text not null default 'pending'
                 check (status in ('pending', 'approved', 'rejected')),
  submitted_at   timestamptz not null default now(),
  decided_by     uuid
                 references public.auth_users(id) on delete restrict,
  decided_at     timestamptz,
  decision_note  text
                 check (decision_note is null or char_length(decision_note) <= 1000),

  -- No self-approval
  constraint tutor_applications_decider_not_applicant
    check (decided_by is null or decided_by <> applicant_id),
  -- Decision fields are set together, and only when decided
  constraint tutor_applications_decision_consistent
    check (
      (status = 'pending' and decided_by is null and decided_at is null)
      or (status in ('approved', 'rejected')
          and decided_by is not null and decided_at is not null)
    ),
  constraint tutor_applications_decided_after_submitted
    check (decided_at is null or decided_at >= submitted_at)
);

-- One open application per applicant
create unique index tutor_applications_one_pending_key
  on public.tutor_applications (applicant_id)
  where status = 'pending';

create index tutor_applications_status_idx
  on public.tutor_applications (status, submitted_at desc);

-- 2. Subjects requested in an application
create table public.tutor_application_subjects (
  application_id  uuid not null
                  references public.tutor_applications(id) on delete restrict,
  subject_id      uuid not null
                  references public.subjects(id) on delete restrict,
  primary key (application_id, subject_id)
);

-- 3. Approved tutors (one profile per account)
create table public.tutor_profiles (
  user_id         uuid primary key
                  references public.auth_users(id) on delete restrict,
  application_id  uuid not null unique
                  references public.tutor_applications(id) on delete restrict,
  status          text not null default 'active'
                  check (status in ('active', 'suspended', 'withdrawn')),
  approved_at     timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger tutor_profiles_touch_updated_at
  before update on public.tutor_profiles
  for each row execute function public.auth_touch_updated_at();

-- 4. Subjects each tutor may teach. Removing keeps the history.
create table public.tutor_subjects (
  id              uuid primary key default gen_random_uuid(),
  tutor_user_id   uuid not null
                  references public.tutor_profiles(user_id) on delete restrict,
  subject_id      uuid not null
                  references public.subjects(id) on delete restrict,
  added_at        timestamptz not null default now(),
  removed_at      timestamptz,
  constraint tutor_subjects_removed_after_added
    check (removed_at is null or removed_at >= added_at)
);

-- A subject is active for a tutor at most once
create unique index tutor_subjects_one_active_key
  on public.tutor_subjects (tutor_user_id, subject_id)
  where removed_at is null;

-- 5. Decision function: the only path that approves or rejects
create or replace function public.auth_decide_tutor_application(
  p_application_id uuid,
  p_approve        boolean,
  p_note           text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v        public.tutor_applications%rowtype;
  v_actor  uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set';
  end if;

  perform private.auth_assert_usable(v_actor, 'account');
  
  select * into v
  from public.tutor_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'application not found';
  end if;
  if v.status <> 'pending' then
    raise exception 'application already decided';
  end if;
  if v_actor = v.applicant_id then
    raise exception 'self-approval is not allowed' using errcode = '42501';
  end if;

  perform public.auth_require_permission(v_actor, 'tutor:approve');

  if not p_approve then
    update public.tutor_applications
       set status = 'rejected', decided_by = v_actor,
           decided_at = now(), decision_note = p_note
     where id = p_application_id;
    return;
  end if;

  -- Approval needs at least one requested subject
  if not exists (
    select 1 from public.tutor_application_subjects
    where application_id = p_application_id
  ) then
    raise exception 'application has no subjects';
  end if;

  update public.tutor_applications
     set status = 'approved', decided_by = v_actor,
         decided_at = now(), decision_note = p_note
   where id = p_application_id;

  -- Profile: create, or reactivate a previously withdrawn one
  insert into public.tutor_profiles (user_id, application_id)
  values (v.applicant_id, p_application_id)
  on conflict (user_id) do update
    set status = 'active',
        application_id = excluded.application_id,
        approved_at = now();

  -- Approved subjects
  insert into public.tutor_subjects (tutor_user_id, subject_id)
  select v.applicant_id, s.subject_id
  from public.tutor_application_subjects s
  where s.application_id = p_application_id
  on conflict (tutor_user_id, subject_id) where removed_at is null
  do nothing;

  -- Grant the tutor role, unless it is already active
  if not exists (
    select 1 from public.user_roles
    where user_id = v.applicant_id and role_name = 'tutor' and revoked_at is null
  ) then
    insert into public.user_roles (user_id, role_name, granted_by, reason)
    values (v.applicant_id, 'tutor', v_actor, 'tutor application approved');
  end if;
end $$;

-- 6. Security: backend only
alter table public.tutor_applications          enable row level security;
alter table public.tutor_application_subjects enable row level security;
alter table public.tutor_profiles              enable row level security;
alter table public.tutor_subjects              enable row level security;

revoke all on public.tutor_applications, public.tutor_application_subjects,
              public.tutor_profiles, public.tutor_subjects
  from anon, authenticated;

-- 7. Function lock-down
revoke all on function public.auth_decide_tutor_application(uuid, boolean, text) from public;
grant execute on function public.auth_decide_tutor_application(uuid, boolean, text)
  to phoenix_auth_backend;

-- 8. Backend grants
grant select, insert       on public.tutor_applications          to phoenix_auth_backend;
grant select, insert       on public.tutor_application_subjects to phoenix_auth_backend;
grant select, insert, update on public.tutor_profiles            to phoenix_auth_backend;
grant select, insert, update on public.tutor_subjects            to phoenix_auth_backend;

commit;
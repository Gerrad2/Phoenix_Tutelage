-- ============================================================
-- 20261204000005_content_review.sql
-- Review workflow for lesson and resource versions.
-- Runs after 20261204000004_academic_content.sql.
-- Only auth_transition_content() changes a version's status.
-- Not yet tested.
-- ============================================================

begin;

-- 1. Review audit (append-only).
--    version_id has no foreign key because it points to two tables.
--    The transition function is the only writer.
create table public.content_review_events (
  id            uuid primary key default gen_random_uuid(),
  content_kind  text not null
                check (content_kind in ('lesson', 'resource')),
  version_id    uuid not null,
  actor_id      uuid not null
                references public.auth_users(id) on delete restrict,
  from_status   public.content_status not null,
  to_status     public.content_status not null,
  note          text
                check (note is null or char_length(note) <= 1000),
  created_at    timestamptz not null default now(),

  constraint content_review_events_changes
    check (from_status <> to_status)
);

create index content_review_events_version_idx
  on public.content_review_events (version_id, created_at);

alter table public.content_review_events enable row level security;
revoke all on public.content_review_events from anon, authenticated;

create trigger content_review_events_no_mutation
  before update or delete on public.content_review_events
  for each row execute function public.auth_block_mutation();

-- 2. Permission check. Raises if the actor lacks the permission,
--    or if the permission requires MFA and the session is not AAL 2.
create or replace function public.auth_require_permission(
  p_user uuid,
  p_permission text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_found boolean;
  v_mfa   boolean;
begin
  select count(*) > 0, coalesce(bool_or(rp.requires_mfa), false)
    into v_found, v_mfa
  from public.user_roles ur
  join public.role_permissions rp on rp.role_name = ur.role_name
  where ur.user_id = p_user
    and ur.revoked_at is null
    and rp.permission = p_permission;

  if not v_found then
    raise exception 'permission denied: %', p_permission using errcode = '42501';
  end if;

  if v_mfa and coalesce(nullif(current_setting('auth.actor_aal', true), ''), '1') <> '2' then
    raise exception 'MFA required for %', p_permission using errcode = '42501';
  end if;
end $$;

revoke all on function public.auth_require_permission(uuid, text) from public;

-- 3. Transition function: the only path that changes a version's status
create or replace function public.auth_transition_content(
  p_kind        text,
  p_version_id  uuid,
  p_action      text,
  p_note        text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := nullif(current_setting('auth.actor_id', true), '')::uuid;
  v_status  public.content_status;
  v_author  uuid;
  v_parent  uuid;
  v_file    uuid;
  v_new     public.content_status;
  v_scan    public.file_scan_status;
  v_qc      text;
begin
  if v_actor is null then
    raise exception 'auth.actor_id is not set' using errcode = '42501';
  end if;
  perform private.auth_assert_usable(v_actor, 'account');

  -- Lock the version row for the whole transition
  if p_kind = 'lesson' then
    select lv.status, lv.author_id, lv.lesson_id
      into v_status, v_author, v_parent
    from public.lesson_versions lv where lv.id = p_version_id for update;
  elsif p_kind = 'resource' then
    select rv.status, rv.author_id, rv.resource_id, rv.file_asset_id
      into v_status, v_author, v_parent, v_file
    from public.resource_versions rv where rv.id = p_version_id for update;
  elsif p_kind = 'question' then
    select qv.status, qv.author_id, qv.question_id
      into v_status, v_author, v_parent
    from public.question_versions qv where qv.id = p_version_id for update;
  else
    raise exception 'unknown content kind: %', p_kind using errcode = '22023';
  end if;

  if v_status is null then
    raise exception 'version not found' using errcode = 'P0002';
  end if;

  -- Author actions
  if p_action = 'submit' then
    if v_actor <> v_author then
      raise exception 'only the author can submit' using errcode = '42501';
    end if;
    if v_status not in ('draft', 'revision_requested') then
      raise exception 'cannot submit from status %', v_status using errcode = '42501';
    end if;
    perform private.auth_require_permission(v_actor, 'content:submit_own');

    if p_kind = 'resource' then
      select fa.scan_status into v_scan from public.file_assets fa where fa.id = v_file;
      if v_scan is distinct from 'clean' then
        raise exception 'file must pass malware scanning first' using errcode = '42501';
      end if;
    end if;

    if p_kind = 'question' then
      if not exists (
        select 1 from private.question_keys k where k.question_version_id = p_version_id
      ) then
        raise exception 'answer key is required before submission' using errcode = '22023';
      end if;
    end if;

    v_new := 'submitted';

  -- Reviewer actions
  else
    if v_actor = v_author then
      raise exception 'authors cannot review their own content' using errcode = '42501';
    end if;
    perform private.auth_require_permission(v_actor, 'content:review');

    if p_action = 'start_review' and v_status = 'submitted' then
      v_new := 'under_review';

    elsif p_action = 'approve' and v_status = 'under_review' then
      if p_kind = 'question' then
        select r.result into v_qc
        from public.question_qc_runs r
        where r.question_version_id = p_version_id
        order by r.created_at desc
        limit 1;
        if v_qc is distinct from 'passed' then
          raise exception 'latest quality control run must pass before approval'
            using errcode = '42501';
        end if;
      end if;
      v_new := 'approved';

    elsif p_action = 'request_revision' and v_status = 'under_review' then
      v_new := 'revision_requested';

    elsif p_action = 'publish' and v_status = 'approved' then
      v_new := 'published';

    elsif p_action = 'retire' and v_status = 'published' then
      v_new := 'retired';

    else
      raise exception 'invalid action % from status %', p_action, v_status
        using errcode = '42501';
    end if;
  end if;

  -- Publishing retires the previous published version first,
  -- so the one-published index is never broken
  if v_new = 'published' then
    if p_kind = 'lesson' then
      update public.lesson_versions
         set status = 'retired', updated_at = now()
       where lesson_id = v_parent and status = 'published';
    elsif p_kind = 'resource' then
      update public.resource_versions
         set status = 'retired', updated_at = now()
       where resource_id = v_parent and status = 'published';
    else
      update public.question_versions
         set status = 'retired', updated_at = now()
       where question_id = v_parent and status = 'published';
    end if;
  end if;

  -- Apply the new status and its timestamps
  if p_kind = 'lesson' then
    update public.lesson_versions set
      status       = v_new,
      updated_at   = now(),
      submitted_at = case when v_new = 'submitted' then now() else submitted_at end,
      decided_at   = case when v_new in ('approved', 'revision_requested') then now() else decided_at end,
      published_at = case when v_new = 'published' then now() else published_at end
    where id = p_version_id;

  elsif p_kind = 'resource' then
    update public.resource_versions set
      status       = v_new,
      updated_at   = now(),
      submitted_at = case when v_new = 'submitted' then now() else submitted_at end,
      decided_at   = case when v_new in ('approved', 'revision_requested') then now() else decided_at end,
      published_at = case when v_new = 'published' then now() else published_at end
    where id = p_version_id;

  else
    update public.question_versions set
      status       = v_new,
      updated_at   = now(),
      submitted_at = case when v_new = 'submitted' then now() else submitted_at end,
      decided_at   = case when v_new in ('approved', 'revision_requested') then now() else decided_at end,
      published_at = case when v_new = 'published' then now() else published_at end
    where id = p_version_id;
  end if;

  -- Audit trail
  insert into public.content_review_events
    (content_kind, version_id, actor_id, from_status, to_status, note)
  values
    (p_kind, p_version_id, v_actor, v_status, v_new, p_note);
end $$;

-- 4. Lock down the function: only the backend role may call it
revoke all on function public.auth_transition_content(text, uuid, text, text) from public;
grant execute on function public.auth_transition_content(text, uuid, text, text) to phoenix_auth_backend;

-- 5. Backend grants: read and append the audit log
grant select, insert on public.content_review_events to phoenix_auth_backend;

commit;
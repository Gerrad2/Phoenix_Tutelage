-- ============================================================
-- 20261204000020_fix_exam_blueprint_guard.sql
-- Removes the account-gate line from two admin-only triggers.
-- Admin writes do not use the student gate.
-- Runs after 20261204000019_competition_sweep.sql.
-- Not yet tested.
-- ============================================================

begin;

create or replace function private.guard_exam_blueprint()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.exam_blueprints b
    where b.id = new.blueprint_id and b.status = 'published'
  ) then
    raise exception 'exam must use a published blueprint' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function private.guard_exam_item()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.exams e where e.id = old.exam_id and e.status <> 'draft') then
      raise exception 'items cannot be removed from a published exam' using errcode = '42501';
    end if;
    return old;
  end if;

  if exists (select 1 from public.exams e where e.id = new.exam_id and e.status <> 'draft') then
    raise exception 'items cannot be changed on a published exam' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.question_versions v
    join private.question_keys k on k.question_version_id = v.id
    where v.id = new.question_version_id and v.status = 'published'
  ) then
    raise exception 'exam items need a published question with an answer key' using errcode = '42501';
  end if;

  return new;
end $$;

commit;
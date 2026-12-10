-- ============================================================
-- 20261204000021_permission_wrapper.sql
-- Adds private.auth_require_permission, which later files call.
-- The real check lives in public.auth_require_permission (file 5).
-- Runs after 20261204000020_fix_exam_blueprint_guard.sql.
-- Not yet tested.
-- ============================================================

begin;

create or replace function private.auth_require_permission(
  p_user       uuid,
  p_permission text
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.auth_require_permission(p_user, p_permission);
end $$;

revoke all on function private.auth_require_permission(uuid, text) from public;

commit;
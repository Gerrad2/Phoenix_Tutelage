-- ============================================================
-- 20261204000029_role_overview_view.sql
-- Read-only overview of roles, permissions and active holders.
-- Changes no access rules. Runs after 20261204000028_retention_job.sql.
-- Not yet tested.
-- ============================================================

begin;

create or replace view public.role_overview
with (security_invoker = true) as
select
  r.name                as role,
  r.is_privileged,
  rp.permission,
  rp.requires_mfa,
  (select count(*)
     from public.user_roles ur
    where ur.role_name = r.name
      and ur.revoked_at is null) as active_holders
from public.roles r
left join public.role_permissions rp on rp.role_name = r.name;

revoke all on public.role_overview from anon, authenticated;
grant select on public.role_overview to phoenix_auth_backend;

commit;
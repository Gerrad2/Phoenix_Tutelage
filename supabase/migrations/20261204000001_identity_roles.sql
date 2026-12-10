-- ============================================================
-- 20261204000001_identity_roles.sql
-- Profiles, roles, permissions, role grants.
-- Runs after 20261204000000_auth_foundation.sql.
-- Backend-only access. No client role has any grant.
-- Not yet tested.
-- ============================================================

begin;

-- 1. user_profiles: one row per account, same id as auth_users
create table public.user_profiles (
  user_id        uuid primary key
                 references public.auth_users(id) on delete restrict,
  display_name   text not null
                 check (length(btrim(display_name)) between 1 and 60),
  avatar_url     text,
  exam_year      smallint
                 check (exam_year between 2000 and 2100),
  theme          text not null default 'system'
                 check (theme in ('system', 'light', 'dark')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create trigger user_profiles_touch_updated_at
  before update on public.user_profiles
  for each row execute function public.auth_touch_updated_at();

alter table public.user_profiles enable row level security;
revoke all on public.user_profiles from anon, authenticated;

-- 2. roles: fixed list. Adding a role needs a migration.
create table public.roles (
  name           text primary key
                 check (name in (
                   'student', 'tutor', 'moderator', 'administrator',
                   'security_admin', 'main_admin', 'support'
                 )),
  description    text not null,
  is_privileged  boolean not null default false
);

alter table public.roles enable row level security;
revoke all on public.roles from anon, authenticated;

-- 3. role_permissions: what each role may do
create table public.role_permissions (
  role_name     text not null
                references public.roles(name) on delete cascade,
  permission    text not null
                check (length(btrim(permission)) > 0),
  requires_mfa  boolean not null default false,
  primary key (role_name, permission)
);

alter table public.role_permissions enable row level security;
revoke all on public.role_permissions from anon, authenticated;

-- 4. user_roles: who holds which role, with history
create table public.user_roles (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null
               references public.auth_users(id) on delete restrict,
  role_name    text not null
               references public.roles(name) on delete restrict,
  granted_by   uuid
               references public.auth_users(id) on delete restrict,
  granted_at   timestamptz not null default now(),
  revoked_at   timestamptz,
  revoked_by   uuid
               references public.auth_users(id) on delete restrict,
  reason       text not null
               check (length(btrim(reason)) > 0),

  constraint user_roles_revoked_after_granted
    check (revoked_at is null or revoked_at >= granted_at),
  constraint user_roles_revoke_consistent
    check ((revoked_at is null) = (revoked_by is null))
);

create unique index user_roles_active_key
  on public.user_roles (user_id, role_name)
  where revoked_at is null;

create index user_roles_user_idx
  on public.user_roles (user_id);

alter table public.user_roles enable row level security;
revoke all on public.user_roles from anon, authenticated;

-- 5. Seed: roles
insert into public.roles (name, description, is_privileged) values
  ('student',        'Learns, practises, takes assessments', false),
  ('tutor',          'Submits educational content for review', false),
  ('moderator',      'Community moderation and content review', true),
  ('administrator',  'Platform operations and governance', true),
  ('security_admin', 'Security monitoring and remediation', true),
  ('main_admin',     'Full authority; approves admin and security admin grants', true),
  ('support',        'Help-desk tickets; no default access to student records', false)
on conflict (name) do nothing;

-- 6. Seed: permissions per role
insert into public.role_permissions (role_name, permission, requires_mfa) values
  ('student',        'learning:own',           false),
  ('student',        'profile:own',            false),
  ('tutor',          'content:submit_own',     false),
  ('moderator',      'community:moderate',     true),
  ('moderator',      'content:review',         true),
  ('administrator',  'community:moderate',     true),
  ('administrator',  'content:review',         true),
  ('administrator',  'tutor:approve',          true),
  ('administrator',  'role:assign_standard',   true),
  ('administrator',  'battle:administer',      true),
  ('security_admin', 'audit:read',             true),
  ('security_admin', 'account:suspend',        true),
  ('security_admin', 'security:administer',    true),
  ('main_admin',     'role:approve_admin',     true),
  ('main_admin',     'audit:read',             true),
  ('main_admin',     'account:suspend',        true),
  ('main_admin',     'security:administer',    true),
  ('main_admin',     'tutor:approve',          true),
  ('main_admin',     'community:moderate',     true),
  ('main_admin',     'content:review',         true),
  ('main_admin',     'battle:administer',      true),
  ('support',        'ticket:handle',          false)
on conflict (role_name, permission) do nothing;

-- 7. Backend grants (role created in the auth foundation file)
grant select, insert, update on public.user_profiles to phoenix_auth_backend;
grant select, insert, update on public.user_roles     to phoenix_auth_backend;
grant select                  on public.roles         to phoenix_auth_backend;
grant select                  on public.role_permissions to phoenix_auth_backend;

commit;
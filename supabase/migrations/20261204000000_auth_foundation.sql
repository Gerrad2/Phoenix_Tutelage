-- ============================================================
-- Phoenix auth foundation: 12 tables, functions, triggers,
-- backend role, grants. One transaction: all or nothing.
-- Not yet tested. Run first on a disposable Supabase project.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 0. Extension
-- ------------------------------------------------------------
create extension if not exists citext with schema extensions;

-- ------------------------------------------------------------
-- 1. Shared functions (must exist before tables and triggers)
-- ------------------------------------------------------------
create or replace function public.auth_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Append-only guard: rejects UPDATE and DELETE for every role
create or replace function public.auth_block_mutation()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'auth audit table is append-only';
end $$;

-- ------------------------------------------------------------
-- 2. Table 1: auth_users
-- ------------------------------------------------------------
create table public.auth_users (
  id                 uuid primary key default gen_random_uuid(),
  email              extensions.citext not null,
  email_verified_at  timestamptz,
  phone              text,
  phone_verified_at  timestamptz,
  status             text not null default 'pending_verification'
                     check (status in ('pending_verification','active','suspended','locked','deleted')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  last_login_at      timestamptz,
  deleted_at         timestamptz,

  constraint auth_users_phone_e164
    check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  constraint auth_users_phone_verified_requires_phone
    check (phone_verified_at is null or phone is not null),
  constraint auth_users_deleted_consistent
    check (deleted_at is null or status = 'deleted')
);

create unique index auth_users_email_key on public.auth_users (email);
create unique index auth_users_phone_verified_key on public.auth_users (phone)
  where phone_verified_at is not null;
create index auth_users_status_idx on public.auth_users (status);

create trigger auth_users_touch_updated_at
  before update on public.auth_users
  for each row execute function public.auth_touch_updated_at();

alter table public.auth_users enable row level security;
revoke all on public.auth_users from anon, authenticated;

-- ------------------------------------------------------------
-- 3. Table 2: auth_credentials
-- ------------------------------------------------------------
create table public.auth_credentials (
  user_id             uuid primary key
                      references public.auth_users(id) on delete cascade,
  password_hash       text not null,
  algorithm           text not null default 'argon2id'
                      check (algorithm = 'argon2id'),
  memory_kib          integer not null default 19456
                      check (memory_kib >= 19456),
  iterations          integer not null default 2
                      check (iterations >= 2),
  parallelism         integer not null default 1
                      check (parallelism >= 1),
  password_changed_at timestamptz not null default now(),
  failed_attempts     integer not null default 0
                      check (failed_attempts >= 0),
  locked_until        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  constraint auth_credentials_hash_format
    check (password_hash like '$argon2id$v=19$%'),
  constraint auth_credentials_lock_sane
    check (locked_until is null or locked_until > created_at)
);

create trigger auth_credentials_touch_updated_at
  before update on public.auth_credentials
  for each row execute function public.auth_touch_updated_at();

alter table public.auth_credentials enable row level security;
revoke all on public.auth_credentials from anon, authenticated;

-- ------------------------------------------------------------
-- 4. Table 6: auth_sessions (created before refresh tokens)
-- ------------------------------------------------------------
create table public.auth_sessions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null
                  references public.auth_users(id) on delete cascade,
  device_name     text,
  device_id       text,
  ip_hash         text,
  user_agent      text,
  aal             smallint not null default 1
                  check (aal in (1, 2)),
  created_at      timestamptz not null default now(),
  last_seen_at    timestamptz not null default now(),
  expires_at      timestamptz not null,
  revoked_at      timestamptz,
  revoked_reason  text
                  check (revoked_reason in
                    ('logout', 'password_reset', 'reuse_detected', 'admin', 'expired')),

  constraint auth_sessions_expiry_after_created
    check (expires_at > created_at),
  constraint auth_sessions_last_seen_after_created
    check (last_seen_at >= created_at),
  constraint auth_sessions_revoked_consistent
    check ((revoked_at is null) = (revoked_reason is null)),
  constraint auth_sessions_revoked_after_created
    check (revoked_at is null or revoked_at >= created_at)
);

create index auth_sessions_user_active_idx
  on public.auth_sessions (user_id) where revoked_at is null;
create index auth_sessions_expires_idx
  on public.auth_sessions (expires_at);

alter table public.auth_sessions enable row level security;
revoke all on public.auth_sessions from anon, authenticated;

-- ------------------------------------------------------------
-- 5. Table 3: auth_email_verifications
-- ------------------------------------------------------------
create table public.auth_email_verifications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null
                references public.auth_users(id) on delete cascade,
  token_hash    text not null,
  purpose       text not null
                check (purpose in ('signup', 'email_change')),
  target_email  extensions.citext not null,
  expires_at    timestamptz not null,
  used_at       timestamptz,
  last_sent_at  timestamptz not null default now(),
  created_at    timestamptz not null default now(),

  constraint auth_email_verifications_expiry
    check (expires_at > created_at),
  constraint auth_email_verifications_expiry_window
    check (expires_at <= created_at + interval '24 hours'),
  constraint auth_email_verifications_used_after_created
    check (used_at is null or used_at >= created_at)
);

create unique index auth_email_verifications_one_live_key
  on public.auth_email_verifications (user_id, purpose) where used_at is null;
create unique index auth_email_verifications_token_key
  on public.auth_email_verifications (token_hash);
create index auth_email_verifications_expires_idx
  on public.auth_email_verifications (expires_at);

alter table public.auth_email_verifications enable row level security;
revoke all on public.auth_email_verifications from anon, authenticated;

-- ------------------------------------------------------------
-- 6. Table 4: auth_password_resets
-- ------------------------------------------------------------
create table public.auth_password_resets (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null
                  references public.auth_users(id) on delete cascade,
  token_hash      text not null,
  expires_at      timestamptz not null,
  used_at         timestamptz,
  request_ip_hash text,
  last_sent_at    timestamptz not null default now(),
  created_at      timestamptz not null default now(),

  constraint auth_password_resets_expiry
    check (expires_at > created_at),
  constraint auth_password_resets_expiry_window
    check (expires_at <= created_at + interval '30 minutes'),
  constraint auth_password_resets_used_after_created
    check (used_at is null or used_at >= created_at)
);

create unique index auth_password_resets_one_live_key
  on public.auth_password_resets (user_id) where used_at is null;
create unique index auth_password_resets_token_key
  on public.auth_password_resets (token_hash);
create index auth_password_resets_expires_idx
  on public.auth_password_resets (expires_at);

alter table public.auth_password_resets enable row level security;
revoke all on public.auth_password_resets from anon, authenticated;

-- ------------------------------------------------------------
-- 7. Table 5: auth_otp_codes
-- ------------------------------------------------------------
create table public.auth_otp_codes (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null
                   references public.auth_users(id) on delete cascade,
  purpose          text not null
                   check (purpose in ('phone_verify', 'login_mfa')),
  channel          text not null
                   check (channel in ('sms', 'email')),
  code_hash        text not null,
  expires_at       timestamptz not null,
  attempts         integer not null default 0 check (attempts >= 0),
  max_attempts     integer not null default 3 check (max_attempts between 1 and 3),
  used_at          timestamptz,
  last_sent_at     timestamptz not null default now(),
  request_ip_hash  text,
  created_at       timestamptz not null default now(),

  constraint auth_otp_codes_expiry
    check (expires_at > created_at),
  constraint auth_otp_codes_expiry_window
    check (expires_at <= created_at + interval '60 seconds'),
  constraint auth_otp_codes_phone_verify_channel
    check (purpose <> 'phone_verify' or channel = 'sms'),
  constraint auth_otp_codes_attempts_cap
    check (attempts <= max_attempts),
  constraint auth_otp_codes_used_after_created
    check (used_at is null or used_at >= created_at)
);

create unique index auth_otp_codes_one_live_key
  on public.auth_otp_codes (user_id, purpose) where used_at is null;
create index auth_otp_codes_expires_idx
  on public.auth_otp_codes (expires_at);

alter table public.auth_otp_codes enable row level security;
revoke all on public.auth_otp_codes from anon, authenticated;

-- ------------------------------------------------------------
-- 8. Table 7: auth_refresh_tokens
-- ------------------------------------------------------------
create table public.auth_refresh_tokens (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null
              references public.auth_sessions(id) on delete cascade,
  user_id     uuid not null
              references public.auth_users(id) on delete cascade,
  token_hash  text not null,
  family_id   uuid not null,
  parent_id   uuid
              references public.auth_refresh_tokens(id) on delete set null,
  ip_hash     text,
  issued_at   timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  revoked_at  timestamptz,

  constraint auth_refresh_tokens_expiry_after_issue
    check (expires_at > issued_at),
  constraint auth_refresh_tokens_expiry_window
    check (expires_at <= issued_at + interval '30 days'),
  constraint auth_refresh_tokens_used_after_issue
    check (used_at is null or used_at >= issued_at),
  constraint auth_refresh_tokens_revoked_after_issue
    check (revoked_at is null or revoked_at >= issued_at),
  constraint auth_refresh_tokens_not_self_parent
    check (parent_id is null or parent_id <> id)
);

create unique index auth_refresh_tokens_token_key
  on public.auth_refresh_tokens (token_hash);
create index auth_refresh_tokens_family_idx
  on public.auth_refresh_tokens (family_id);
create index auth_refresh_tokens_session_idx
  on public.auth_refresh_tokens (session_id);
create index auth_refresh_tokens_user_idx
  on public.auth_refresh_tokens (user_id);
create index auth_refresh_tokens_expires_idx
  on public.auth_refresh_tokens (expires_at);

alter table public.auth_refresh_tokens enable row level security;
revoke all on public.auth_refresh_tokens from anon, authenticated;

-- ------------------------------------------------------------
-- 9. Table 8: auth_mfa_factors
-- ------------------------------------------------------------
create table public.auth_mfa_factors (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null
                          references public.auth_users(id) on delete cascade,
  factor_type             text not null
                          check (factor_type in ('totp', 'passkey')),
  label                   text,
  totp_secret_encrypted   bytea,
  last_totp_step          bigint,
  passkey_credential_id   bytea,
  passkey_public_key      bytea,
  passkey_sign_count      bigint,
  last_used_at            timestamptz,
  verified_at             timestamptz,
  created_at              timestamptz not null default now(),
  revoked_at              timestamptz,

  constraint auth_mfa_factors_totp_shape
    check (factor_type <> 'totp' or (
      totp_secret_encrypted is not null
      and passkey_credential_id is null
      and passkey_public_key is null
      and passkey_sign_count is null
    )),
  constraint auth_mfa_factors_passkey_shape
    check (factor_type <> 'passkey' or (
      passkey_credential_id is not null
      and passkey_public_key is not null
      and passkey_sign_count is not null
      and totp_secret_encrypted is null
      and last_totp_step is null
    )),
  constraint auth_mfa_factors_verified_after_created
    check (verified_at is null or verified_at >= created_at),
  constraint auth_mfa_factors_revoked_after_created
    check (revoked_at is null or revoked_at >= created_at),
  constraint auth_mfa_factors_nonnegative
    check ((last_totp_step is null or last_totp_step >= 0)
       and (passkey_sign_count is null or passkey_sign_count >= 0))
);

create unique index auth_mfa_factors_passkey_credential_key
  on public.auth_mfa_factors (passkey_credential_id)
  where passkey_credential_id is not null;
create index auth_mfa_factors_user_active_idx
  on public.auth_mfa_factors (user_id)
  where revoked_at is null and verified_at is not null;

alter table public.auth_mfa_factors enable row level security;
revoke all on public.auth_mfa_factors from anon, authenticated;

-- ------------------------------------------------------------
-- 10. Table 9: auth_recovery_codes
-- ------------------------------------------------------------
create table public.auth_recovery_codes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null
              references public.auth_users(id) on delete cascade,
  batch_id    uuid not null,
  code_hash   text not null,
  used_at     timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now(),

  constraint auth_recovery_codes_used_after_created
    check (used_at is null or used_at >= created_at),
  constraint auth_recovery_codes_revoked_after_created
    check (revoked_at is null or revoked_at >= created_at)
);

create unique index auth_recovery_codes_hash_key
  on public.auth_recovery_codes (code_hash);
create index auth_recovery_codes_user_live_idx
  on public.auth_recovery_codes (user_id)
  where used_at is null and revoked_at is null;
create index auth_recovery_codes_batch_idx
  on public.auth_recovery_codes (batch_id);

alter table public.auth_recovery_codes enable row level security;
revoke all on public.auth_recovery_codes from anon, authenticated;

-- ------------------------------------------------------------
-- 11. Table 10: auth_login_attempts
-- ------------------------------------------------------------
create table public.auth_login_attempts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid
                   references public.auth_users(id) on delete set null,
  email_attempted  extensions.citext not null,
  ip_hash          text,
  outcome          text not null
                   check (outcome in (
                     'success', 'wrong_password', 'unknown_email',
                     'mfa_failed', 'locked', 'rate_limited'
                   )),
  user_agent       text,
  created_at       timestamptz not null default now()
);

create index auth_login_attempts_email_time_idx
  on public.auth_login_attempts (email_attempted, created_at desc);
create index auth_login_attempts_ip_time_idx
  on public.auth_login_attempts (ip_hash, created_at desc);
create index auth_login_attempts_user_time_idx
  on public.auth_login_attempts (user_id, created_at desc);
create index auth_login_attempts_created_idx
  on public.auth_login_attempts (created_at);

alter table public.auth_login_attempts enable row level security;
revoke all on public.auth_login_attempts from anon, authenticated;

-- ------------------------------------------------------------
-- 12. Table 11: auth_account_status_history (append-only)
--     FIX: user_id and changed_by are RESTRICT, not cascade/set null
-- ------------------------------------------------------------
create table public.auth_account_status_history (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null
                   references public.auth_users(id) on delete restrict,
  from_status      text
                   check (from_status in
                     ('pending_verification', 'active', 'suspended', 'locked', 'deleted')),
  to_status        text not null
                   check (to_status in
                     ('pending_verification', 'active', 'suspended', 'locked', 'deleted')),
  reason           text not null
                   check (length(btrim(reason)) > 0),
  changed_by       uuid
                   references public.auth_users(id) on delete restrict,
  changed_by_role  text,
  starts_at        timestamptz not null default now(),
  ends_at          timestamptz,
  created_at       timestamptz not null default now(),

  constraint auth_account_status_history_changed
    check (from_status is null or from_status <> to_status),
  constraint auth_account_status_history_window
    check (ends_at is null or ends_at > starts_at),
  constraint auth_account_status_history_actor_role
    check ((changed_by is null) = (changed_by_role is null))
);

create index auth_account_status_history_user_idx
  on public.auth_account_status_history (user_id, starts_at desc);

alter table public.auth_account_status_history enable row level security;
revoke all on public.auth_account_status_history from anon, authenticated;

create trigger auth_account_status_history_no_mutation
  before update or delete on public.auth_account_status_history
  for each row execute function public.auth_block_mutation();

-- ------------------------------------------------------------
-- 13. Table 12: auth_security_events (append-only)
--     FIX: user_id RESTRICT; session_id is a plain uuid, no FK
-- ------------------------------------------------------------
create table public.auth_security_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid
              references public.auth_users(id) on delete restrict,
  event_type  text not null
              check (length(btrim(event_type)) > 0),
  severity    text not null
              check (severity in ('info', 'warning', 'critical')),
  session_id  uuid,
  ip_hash     text,
  metadata    jsonb not null default '{}'::jsonb
              check (jsonb_typeof(metadata) = 'object'),
  created_at  timestamptz not null default now()
);

create index auth_security_events_user_idx
  on public.auth_security_events (user_id, created_at desc);
create index auth_security_events_severity_idx
  on public.auth_security_events (severity, created_at desc);
create index auth_security_events_created_idx
  on public.auth_security_events (created_at);

alter table public.auth_security_events enable row level security;
revoke all on public.auth_security_events from anon, authenticated;

create trigger auth_security_events_no_mutation
  before update or delete on public.auth_security_events
  for each row execute function public.auth_block_mutation();

-- ------------------------------------------------------------
-- 14. Status history trigger (logs every auth_users.status change)
--     Backend sets these per transaction before updating status:
--       auth.status_reason, auth.actor_id, auth.actor_role
-- ------------------------------------------------------------
create or replace function public.auth_log_status_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    insert into public.auth_account_status_history
      (user_id, from_status, to_status, reason, changed_by, changed_by_role, starts_at)
    values
      (new.id, old.status, new.status,
       coalesce(nullif(current_setting('auth.status_reason', true), ''), 'unspecified'),
       nullif(current_setting('auth.actor_id', true), '')::uuid,
       nullif(current_setting('auth.actor_role', true), ''),
       now());
  end if;
  return new;
end $$;

create trigger auth_users_log_status
  after update of status on public.auth_users
  for each row execute function public.auth_log_status_change();

-- ------------------------------------------------------------
-- 15. Backend role. Login role is granted this separately.
-- ------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'phoenix_auth_backend') then
    create role phoenix_auth_backend nologin;
  end if;
end $$;

grant usage on schema public to phoenix_auth_backend;

grant select, insert, update on
  public.auth_users,
  public.auth_credentials,
  public.auth_email_verifications,
  public.auth_password_resets,
  public.auth_otp_codes,
  public.auth_sessions,
  public.auth_refresh_tokens,
  public.auth_mfa_factors,
  public.auth_recovery_codes
to phoenix_auth_backend;

grant select, insert on
  public.auth_login_attempts,
  public.auth_account_status_history,
  public.auth_security_events
to phoenix_auth_backend;

commit;
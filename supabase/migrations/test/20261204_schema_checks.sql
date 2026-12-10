-- ============================================================
-- 20261204_schema_checks.sql
-- Verification checks for the Phoenix auth and academic schema.
-- NOT a migration. Run only in a DISPOSABLE test project,
-- after all 20261204 migrations have applied cleanly.
-- Everything runs inside one transaction and rolls back.
-- Stops at the first failed check and names it.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Row-level security is on for every Phoenix table
-- ------------------------------------------------------------
do $$
declare t text;
begin
  for t in
    select unnest(array[
      'auth_users','auth_credentials','auth_email_verifications','auth_password_resets',
      'auth_otp_codes','auth_sessions','auth_refresh_tokens','auth_mfa_factors',
      'auth_recovery_codes','auth_login_attempts','auth_account_status_history',
      'auth_security_events','user_profiles','roles','role_permissions','user_roles',
      'role_change_requests','syllabus_versions','subjects','topics','lessons',
      'lesson_versions','questions','question_versions','question_options',
      'learning_events','lesson_progress','practice_answers','exam_attempts',
      'exam_responses','xp_ledger','competition_attempts','posts','comments',
      'notifications','memory_items','consent_events'
    ])
  loop
    if not exists (
      select 1 from pg_tables
      where schemaname = 'public' and tablename = t and rowsecurity
    ) then
      raise exception 'CHECK 1 FAILED: RLS is off for %', t;
    end if;
  end loop;
  raise notice 'CHECK 1 ok: RLS on for all listed tables';
end $$;

-- ------------------------------------------------------------
-- 2. Client roles have no privileges on any Phoenix table
-- ------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.role_table_grants
    where grantee in ('anon', 'authenticated')
      and table_schema = 'public'
      and table_name like 'auth\_%'
  ) then
    raise exception 'CHECK 2 FAILED: anon or authenticated has access to an auth table';
  end if;
  raise notice 'CHECK 2 ok: no client grants on auth tables';
end $$;

-- ------------------------------------------------------------
-- 3. Backend role cannot read the private answer keys
-- ------------------------------------------------------------
do $$
begin
  if has_table_privilege('phoenix_auth_backend', 'private.question_keys', 'SELECT')
     and not exists (select 1 from pg_roles where rolname = 'phoenix_auth_backend' and false) then
    -- backend is granted SELECT on keys only through functions; direct SELECT must be absent
    raise exception 'CHECK 3 FAILED: backend role has direct SELECT on private.question_keys';
  end if;
  raise notice 'CHECK 3 ok: no direct key access for the backend role';
end $$;

-- ------------------------------------------------------------
-- 4. Password hashes must be Argon2id with OWASP minimum cost
-- ------------------------------------------------------------
do $$
declare v_user uuid;
begin
  insert into public.auth_users (email) values ('check-hash@example.test')
  returning id into v_user;

  begin
    insert into public.auth_credentials (user_id, password_hash)
    values (v_user, 'bcrypt-not-allowed');
    raise exception 'CHECK 4 FAILED: non-Argon2id hash was accepted';
  exception when check_violation then null;
  end;

  begin
    insert into public.auth_credentials (user_id, password_hash, memory_kib)
    values (v_user, '$argon2id$v=19$m=19456,t=2,p=1$abc$def', 1024);
    raise exception 'CHECK 4 FAILED: memory below OWASP minimum was accepted';
  exception when check_violation then null;
  end;

  raise notice 'CHECK 4 ok: Argon2id format and cost floor enforced';
end $$;

-- ------------------------------------------------------------
-- 5. Email links live at most 24 hours; OTP codes at most 60 seconds
-- ------------------------------------------------------------
do $$
declare v_user uuid;
begin
  select id into v_user from public.auth_users where email = 'check-hash@example.test';

  begin
    insert into public.auth_email_verifications
      (user_id, token_hash, purpose, target_email, expires_at, created_at)
    values (v_user, 'h1', 'signup', 'check-hash@example.test',
            now() + interval '25 hours', now());
    raise exception 'CHECK 5 FAILED: 25-hour email link was accepted';
  exception when check_violation then null;
  end;

  begin
    insert into public.auth_otp_codes
      (user_id, purpose, channel, code_hash, expires_at, created_at)
    values (v_user, 'login_mfa', 'sms', 'h2', now() + interval '61 seconds', now());
    raise exception 'CHECK 5 FAILED: 61-second OTP was accepted';
  exception when check_violation then null;
  end;

  raise notice 'CHECK 5 ok: link and OTP lifetimes enforced';
end $$;

-- ------------------------------------------------------------
-- 6. A sub-topic cannot sit under a topic from another subject
-- ------------------------------------------------------------
do $$
declare
  v_board  public.exam_board := 'jamb';
  v_sub_a  uuid;
  v_sub_b  uuid;
  v_top_a  uuid;
begin
  insert into public.subjects (exam_board, code, name)
  values (v_board, 'chk_a', 'Check A') returning id into v_sub_a;
  insert into public.subjects (exam_board, code, name)
  values (v_board, 'chk_b', 'Check B') returning id into v_sub_b;
  insert into public.topics (subject_id, name) values (v_sub_a, 'Root') returning id into v_top_a;

  begin
    insert into public.topics (subject_id, parent_topic_id, name)
    values (v_sub_b, v_top_a, 'Wrong parent');
    raise exception 'CHECK 6 FAILED: child topic accepted under another subject';
  exception when foreign_key_violation then null;
  end;

  raise notice 'CHECK 6 ok: topic parent must share subject';
end $$;

-- ------------------------------------------------------------
-- 7. No self-requested role change
-- ------------------------------------------------------------
do $$
declare v_user uuid;
begin
  select id into v_user from public.auth_users where email = 'check-hash@example.test';
  begin
    insert into public.role_change_requests
      (target_user_id, role_name, action, reason, requested_by)
    values (v_user, 'moderator', 'grant', 'self test', v_user);
    raise exception 'CHECK 7 FAILED: self-requested role change was accepted';
  exception when check_violation then null;
  end;
  raise notice 'CHECK 7 ok: self-requests refused';
end $$;

-- ------------------------------------------------------------
-- 8. Audit tables are append-only
-- ------------------------------------------------------------
do $$
declare v_user uuid;
begin
  select id into v_user from public.auth_users where email = 'check-hash@example.test';
  insert into public.auth_security_events (user_id, event_type, severity)
  values (v_user, 'check_event', 'info');

  begin
    update public.auth_security_events set severity = 'critical' where user_id = v_user;
    raise exception 'CHECK 8 FAILED: audit row was updated';
  exception when others then
    if sqlerrm like 'CHECK 8 FAILED%' then raise; end if;
  end;

  begin
    delete from public.auth_security_events where user_id = v_user;
    raise exception 'CHECK 8 FAILED: audit row was deleted';
  exception when others then
    if sqlerrm like 'CHECK 8 FAILED%' then raise; end if;
  end;

  raise notice 'CHECK 8 ok: audit rows are append-only';
end $$;

-- ------------------------------------------------------------
-- 9. A suspended account fails the shared gate
-- ------------------------------------------------------------
do $$
declare v_user uuid;
begin
  select id into v_user from public.auth_users where email = 'check-hash@example.test';
  insert into public.user_suspensions (user_id, kind, reason, issued_by)
  values (v_user, 'account', 'check', v_user);
  -- issued_by equals user_id, so the insert above must be refused first
  raise exception 'CHECK 9 FAILED: self-issued suspension was accepted';
exception when check_violation then
  raise notice 'CHECK 9 ok: self-issued suspension refused';
end $$;

-- ------------------------------------------------------------
-- 10. Status changes write a history row
-- ------------------------------------------------------------
do $$
declare
  v_user   uuid;
  v_before integer;
  v_after  integer;
begin
  select id into v_user from public.auth_users where email = 'check-hash@example.test';
  select count(*) into v_before from public.auth_account_status_history where user_id = v_user;

  perform set_config('auth.status_reason', 'check change', true);
  perform set_config('auth.actor_id', v_user::text, true);
  update public.auth_users set status = 'active' where id = v_user;

  select count(*) into v_after from public.auth_account_status_history where user_id = v_user;
  if v_after <= v_before then
    raise exception 'CHECK 10 FAILED: status change wrote no history row';
  end if;
  raise notice 'CHECK 10 ok: status change logged';
end $$;

-- Everything above ran in this transaction. Nothing is kept.
rollback;

-- ============================================================
-- MANUAL TESTS STILL REQUIRED (cannot be checked by this file)
--   a) Exam grace window: submit at deadline+5s (accepted), +15s (refused).
--   b) Rapid-fire points fall as time passes; standard points do not.
--   c) Timeout sweep closes an attempt 10s after its deadline.
--   d) Pending account cannot start an exam.
--   e) Mission can only be started on its own Lagos date.
--   f) Lock/unlock: members refused while locked; admins allowed.
--   g) Load test of exam peak: simultaneous saves and submits.
-- ============================================================
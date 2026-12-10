-- Backend-only RLS policies for auth tables. RLS stays ON.
-- anon and authenticated have no policy, so they get no rows.
-- No DELETE policies: rows are revoked or soft-deleted, not removed.

-- Mutable auth tables: select, insert, update
do $$
declare t text;
begin
  foreach t in array array[
    'auth_users', 'auth_credentials', 'auth_email_verifications',
    'auth_mfa_factors', 'auth_otp_codes', 'auth_password_resets',
    'auth_recovery_codes', 'auth_refresh_tokens', 'auth_sessions'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_backend_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_backend_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_backend_update', t);

    execute format(
      'create policy %I on public.%I for select to phoenix_auth_backend using (true)',
      t || '_backend_select', t);
    execute format(
      'create policy %I on public.%I for insert to phoenix_auth_backend with check (true)',
      t || '_backend_insert', t);
    execute format(
      'create policy %I on public.%I for update to phoenix_auth_backend using (true) with check (true)',
      t || '_backend_update', t);
  end loop;
end $$;

-- Append-only log tables: select, insert only. No update policy.
do $$
declare t text;
begin
  foreach t in array array[
    'auth_login_attempts', 'auth_security_events', 'auth_account_status_history'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_backend_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_backend_insert', t);

    execute format(
      'create policy %I on public.%I for select to phoenix_auth_backend using (true)',
      t || '_backend_select', t);
    execute format(
      'create policy %I on public.%I for insert to phoenix_auth_backend with check (true)',
      t || '_backend_insert', t);
  end loop;
end $$;
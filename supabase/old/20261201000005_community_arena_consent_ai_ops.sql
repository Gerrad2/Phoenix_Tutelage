-- Community, moderation, competitions, XP, consent, AI, notifications, sync, operations, and support.
-- Tables are defined with their core fields and access rules. Detailed fields are confirmed per feature in later migrations.

-- Community: no mandatory moderator per group. Moderators see only cases assigned to them.
create table public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 80),
  description text check (description is null or char_length(description) <= 1000),
  subject_id uuid references public.subjects(id) on delete set null,
  visibility text not null default 'private' check (visibility in ('public','private')),
  status text not null default 'active' check (status in ('active','closed','archived')),
  max_members smallint not null default 50 check (max_members between 2 and 500),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table public.group_memberships (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('member','moderator','owner')),
  status text not null default 'active' check (status in ('active','left','removed','blocked')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.membership_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected','withdrawn')),
  requested_at timestamptz not null default now(),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  check ((status = 'pending') = (decided_at is null))
);
create unique index membership_one_pending on public.membership_requests(group_id, user_id) where status = 'pending';

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 10000),
  state public.moderation_state not null default 'visible',
  created_at timestamptz not null default now(),
  edited_at timestamptz
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  state public.moderation_state not null default 'visible',
  created_at timestamptz not null default now(),
  edited_at timestamptz
);

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 2000),
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, comment_id) = 1)
);

-- One case per report. Only the assigned moderator (or an administrator) sees it.
create table public.moderation_cases (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.content_reports(id) on delete cascade,
  assigned_to uuid references auth.users(id) on delete set null,
  status text not null default 'open' check (status in ('open','assigned','escalated','closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table public.moderation_actions (
  id bigint generated always as identity primary key,
  case_id uuid not null references public.moderation_cases(id) on delete restrict,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('hide','remove','restore','dismiss','escalate','warn')),
  reason text check (reason is null or char_length(reason) <= 2000),
  created_at timestamptz not null default now()
);
create trigger moderation_actions_append_only before update or delete on public.moderation_actions
  for each row execute function private.reject_mutation();

-- Safety signals store the signal type and a reference only, never the extracted contact text.
create table public.safety_signals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  post_id uuid references public.posts(id) on delete set null,
  comment_id uuid references public.comments(id) on delete set null,
  signal_type text not null check (signal_type in ('contact_exchange','abuse','spam')),
  confidence numeric(4,3) check (confidence between 0 and 1),
  detector_version text not null,
  status text not null default 'open' check (status in ('open','reviewed','actioned','dismissed')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  check (num_nonnulls(post_id, comment_id) <= 1)
);

-- Competitions: Arena, Daily Challenge, and official mocks are separate leaderboards and are never merged.
create table public.competition_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z_]{3,40}$'),
  name text not null,
  rules jsonb not null default '{}'::jsonb check (jsonb_typeof(rules) = 'object'),
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  status text not null default 'proposed' check (status in ('proposed','approved','retired')),
  check ((status = 'proposed') or (approved_by is not null and approved_at is not null))
);

create table public.competition_events (
  id uuid primary key default gen_random_uuid(),
  type_id uuid not null references public.competition_types(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 200),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','active','completed','cancelled')),
  created_by uuid not null references auth.users(id) on delete restrict,
  check (ends_at > starts_at)
);

create table public.competition_attempts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.competition_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'joined' check (status in ('joined','submitted','disqualified')),
  score numeric(9,2),
  rank integer check (rank is null or rank > 0),
  joined_at timestamptz not null default now(),
  unique (event_id, user_id),
  check ((score is null) = (rank is null))
);

create table public.daily_challenge_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_date date not null,
  score numeric(7,2),
  submitted_at timestamptz,
  primary key (user_id, challenge_date) -- one permanent attempt per student per day
);

-- XP is calculated and written by the server only. Kept separate from competition scores and exam results.
create table public.xp_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null check (amount <> 0),
  reason text not null,
  source_type text not null,
  source_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, source_type, source_id)
);
create trigger xp_ledger_append_only before update or delete on public.xp_ledger
  for each row execute function private.reject_mutation();

-- Consent: explicit, category-limited, revocable. Covers third-party and AI processing.
create table public.data_sharing_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient_type text not null check (recipient_type in ('ai_provider','analytics','partner')),
  recipient_name text not null check (char_length(recipient_name) between 1 and 120),
  purpose text not null check (char_length(purpose) between 1 and 500),
  data_categories text[] not null check (cardinality(data_categories) > 0),
  policy_version text not null check (char_length(policy_version) between 1 and 80),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (revoked_at is null or revoked_at >= granted_at)
);
create unique index consent_one_active on public.data_sharing_consents(user_id, recipient_name, purpose) where revoked_at is null;

-- AI: no provider keys in the database. Keys live in Supabase secrets for Edge Functions.
create table public.ai_provider_configs (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('anthropic','openai','google_gemini','deepseek')),
  model text not null check (char_length(model) between 1 and 120),
  enabled boolean not null default false,
  data_handling_status text not null default 'unreviewed' check (data_handling_status in ('unreviewed','approved','blocked')),
  unique (provider, model),
  check (not enabled or data_handling_status = 'approved')
);

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('explain','practice','hint','revision','quiz')),
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  created_at timestamptz not null default now(),
  retention_until timestamptz not null
);

-- Message content is encrypted by the application before storage. Only ciphertext is kept.
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content_ciphertext bytea not null,
  key_version smallint not null default 1,
  created_at timestamptz not null default now()
);

-- Learning memory is separate from conversation history. Students can inspect and delete it.
create table public.ai_learning_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  kind text not null check (kind in ('weakness','misconception','preference','goal')),
  note_ciphertext bytea not null,
  key_version smallint not null default 1,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.ai_usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  provider text not null check (provider in ('anthropic','openai','google_gemini','deepseek')),
  requests integer not null default 0 check (requests >= 0),
  input_tokens bigint not null default 0 check (input_tokens >= 0),
  output_tokens bigint not null default 0 check (output_tokens >= 0),
  primary key (user_id, usage_date, provider)
);

-- Notifications: essential messages cannot be switched off.
create table public.notification_types (
  code text primary key,
  is_essential boolean not null default false,
  default_channel text not null default 'in_app' check (default_channel in ('in_app','push','email'))
);

create table public.notification_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  type_code text not null references public.notification_types(code) on delete cascade,
  enabled boolean not null default true,
  channel text not null default 'in_app' check (channel in ('in_app','push','email')),
  primary key (user_id, type_code)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type_code text not null references public.notification_types(code) on delete restrict,
  source_module text not null check (char_length(source_module) between 1 and 60),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  dedupe_key text not null check (char_length(dedupe_key) between 1 and 200),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, dedupe_key)
);

create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('ios','android','web')),
  token_hash bytea not null unique,
  token_ciphertext bytea not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- Offline sync: each operation carries a client key so retries cannot apply twice.
create table public.sync_operations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null check (char_length(device_id) between 1 and 100),
  op_key uuid not null,
  op_type text not null check (char_length(op_type) between 1 and 60),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'accepted' check (status in ('accepted','rejected','duplicate')),
  created_at timestamptz not null default now(),
  unique (user_id, op_key)
);

-- Operations and governance -------------------------------------------------------
create table public.file_asset_scans (
  file_asset_id uuid primary key references public.file_assets(id) on delete cascade,
  engine text not null,
  result public.file_scan_status not null,
  scanned_at timestamptz not null default now()
);

create table public.maintenance_windows (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('platform','web','mobile','api','ai','import','exam')),
  reason text not null check (char_length(reason) between 1 and 500),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.security_incidents (
  id uuid primary key default gen_random_uuid(),
  severity text not null check (severity in ('low','medium','high','critical')),
  status text not null default 'open' check (status in ('open','contained','investigating','resolved','closed')),
  summary text not null check (char_length(summary) between 1 and 2000),
  owner_id uuid references auth.users(id) on delete set null,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  check ((status = 'closed') = (closed_at is not null))
);

create table public.vulnerability_findings (
  id uuid primary key default gen_random_uuid(),
  severity text not null check (severity in ('low','medium','high','critical')),
  asset text not null check (char_length(asset) between 1 and 200),
  owner_id uuid references auth.users(id) on delete set null,
  status text not null default 'open' check (status in ('open','in_progress','accepted_exception','fixed','verified')),
  due_at timestamptz,
  exception_approved_by uuid references auth.users(id) on delete set null,
  exception_expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'accepted_exception' or (exception_approved_by is not null and exception_expires_at is not null))
);

create table public.system_settings (
  key text primary key check (char_length(key) between 1 and 100),
  value jsonb not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Admissions guidance: every requirement cites a dated, verified source. No admission guarantees.
create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 200),
  category text not null check (category in ('federal_university','state_university','private_university','polytechnic','college_of_education','other')),
  state text,
  is_active boolean not null default false
);

create table public.admission_sources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null check (url ~ '^https://'),
  publisher text not null,
  retrieved_on date not null,
  verified_by uuid references auth.users(id) on delete set null,
  verified_on date
);

create table public.admission_requirements (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  course_name text not null check (char_length(course_name) between 2 and 200),
  jamb_subjects text[] not null default '{}',
  o_level_requirements jsonb not null default '{}'::jsonb,
  source_id uuid not null references public.admission_sources(id) on delete restrict,
  valid_from date not null,
  valid_until date,
  is_active boolean not null default false,
  check (valid_until is null or valid_until > valid_from)
);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('account','payments_none','academic','community','technical','privacy','other')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'open' check (status in ('open','assigned','waiting_student','resolved','closed')),
  assigned_to uuid references auth.users(id) on delete set null,
  summary text not null check (char_length(summary) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Access rules for the tables above ---------------------------------------------------
-- Rule of thumb: owner reads own rows; staff read through named permissions; writes go through functions.
do $$
declare t text;
begin
  foreach t in array array['study_groups','group_memberships','membership_requests','posts','comments','content_reports',
    'moderation_cases','moderation_actions','safety_signals','competition_types','competition_events','competition_attempts',
    'daily_challenge_attempts','xp_ledger','data_sharing_consents','ai_provider_configs','ai_conversations','ai_messages',
    'ai_learning_memory','ai_usage_daily','notification_types','notification_preferences','notifications','push_devices',
    'sync_operations','file_asset_scans','maintenance_windows','security_incidents','vulnerability_findings','system_settings',
    'institutions','admission_sources','admission_requirements','support_tickets']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Community reads: members see visible content in their groups. Moderators see only assigned cases.
grant select on public.study_groups, public.group_memberships, public.membership_requests, public.posts, public.comments to authenticated;
create policy groups_read on public.study_groups for select to authenticated
  using (visibility = 'public' or exists (select 1 from public.group_memberships m
         where m.group_id = id and m.user_id = (select auth.uid()) and m.status = 'active'));
create policy memberships_read on public.group_memberships for select to authenticated
  using (user_id = (select auth.uid()) or exists (select 1 from public.group_memberships m
         where m.group_id = group_id and m.user_id = (select auth.uid()) and m.status = 'active'));
create policy posts_read on public.posts for select to authenticated
  using ((state = 'visible' and exists (select 1 from public.group_memberships m
           where m.group_id = group_id and m.user_id = (select auth.uid()) and m.status = 'active'))
         or author_id = (select auth.uid()));
create policy comments_read on public.comments for select to authenticated
  using ((state = 'visible' and exists (select 1 from public.posts p join public.group_memberships m on m.group_id = p.group_id
           where p.id = post_id and m.user_id = (select auth.uid()) and m.status = 'active'))
         or author_id = (select auth.uid()));

grant select on public.content_reports, public.moderation_cases, public.moderation_actions to authenticated;
create policy reports_read on public.content_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or private.can('moderate_community'));
create policy cases_read on public.moderation_cases for select to authenticated
  using (assigned_to = (select auth.uid()) or private.can('suspend_account'));
create policy actions_read on public.moderation_actions for select to authenticated
  using (exists (select 1 from public.moderation_cases c where c.id = case_id and c.assigned_to = (select auth.uid())));

-- Owner-scoped rows
grant select on public.xp_ledger, public.daily_challenge_attempts, public.competition_attempts, public.data_sharing_consents, public.ai_conversations, public.ai_learning_memory, public.ai_usage_daily, public.notifications, public.notification_preferences, public.push_devices, public.sync_operations to authenticated;
create policy xp_own on public.xp_ledger for select to authenticated using (user_id = (select auth.uid()));
create policy daily_own on public.daily_challenge_attempts for select to authenticated using (user_id = (select auth.uid()));
create policy comp_attempts_own on public.competition_attempts for select to authenticated using (user_id = (select auth.uid()));
create policy consent_own on public.data_sharing_consents for select to authenticated using (user_id = (select auth.uid()));
create policy ai_conv_own on public.ai_conversations for select to authenticated using (user_id = (select auth.uid()));
create policy ai_memory_own on public.ai_learning_memory for select to authenticated using (user_id = (select auth.uid()) and deleted_at is null);
create policy ai_usage_own on public.ai_usage_daily for select to authenticated using (user_id = (select auth.uid()));
create policy notif_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notif_prefs_own on public.notification_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy devices_own on public.push_devices for select to authenticated using (user_id = (select auth.uid()));
create policy sync_own on public.sync_operations for select to authenticated using (user_id = (select auth.uid()));

-- Reference reads
grant select on public.competition_types, public.competition_events, public.notification_types, public.institutions, public.admission_requirements, public.admission_sources to authenticated;
create policy comp_types_read on public.competition_types for select to authenticated using (status = 'approved');
create policy comp_events_read on public.competition_events for select to authenticated using (status in ('scheduled','active','completed'));
create policy notif_types_read on public.notification_types for select to authenticated using (true);
create policy institutions_read on public.institutions for select to authenticated using (is_active);
create policy admission_req_read on public.admission_requirements for select to authenticated using (is_active);
create policy admission_src_read on public.admission_sources for select to authenticated using (verified_on is not null);

-- Support tickets: requesters see their own tickets
grant select, insert on public.support_tickets to authenticated;
create policy tickets_own on public.support_tickets for select to authenticated using (requester_id = (select auth.uid()) or private.can('view_audit'));
create policy tickets_insert_own on public.support_tickets for insert to authenticated
  with check (requester_id = (select auth.uid()));

-- Students may change their own notification preferences, but never switch off an essential type.
grant insert, update (enabled, channel) on public.notification_preferences to authenticated;
create policy notif_prefs_write on public.notification_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create function private.block_essential_off() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.enabled = false and exists (select 1 from public.notification_types t where t.code = new.type_code and t.is_essential) then
    raise exception 'essential notifications cannot be turned off' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger notif_prefs_essential before insert or update on public.notification_preferences
  for each row execute function private.block_essential_off();

-- Consent changes go through functions so revocation is recorded in the audit log.
create function public.grant_data_sharing_consent(p_type text, p_name text, p_purpose text, p_categories text[], p_policy text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'sign-in required' using errcode = '42501'; end if;
  insert into public.data_sharing_consents(user_id, recipient_type, recipient_name, purpose, data_categories, policy_version)
  values ((select auth.uid()), p_type, p_name, p_purpose, p_categories, p_policy) returning id into v_id;
  perform private.audit('consent_granted', 'data_sharing_consents', v_id::text, 'success');
  return v_id;
end $$;

create function public.revoke_data_sharing_consent(p_consent uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.data_sharing_consents set revoked_at = now()
    where id = p_consent and user_id = (select auth.uid()) and revoked_at is null;
  if not found then return false; end if;
  perform private.audit('consent_revoked', 'data_sharing_consents', p_consent::text, 'success');
  return true;
end $$;

-- AI learning memory deletion is a soft delete the student controls.
create function public.delete_learning_memory(p_memory uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.ai_learning_memory set deleted_at = now()
    where id = p_memory and user_id = (select auth.uid()) and deleted_at is null;
  return found;
end $$;

grant execute on function public.grant_data_sharing_consent(text, text, text, text[], text) to authenticated;
grant execute on function public.revoke_data_sharing_consent(uuid) to authenticated;
grant execute on function public.delete_learning_memory(uuid) to authenticated;

-- Operations tables are staff-only. Nothing is granted to authenticated for these.
-- Note: staff access is granted per permission in the migration that adds their review screens.
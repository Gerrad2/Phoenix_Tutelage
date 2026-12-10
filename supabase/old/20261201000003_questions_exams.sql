-- Question bank, quality control, import, practice, mistakes, and exams.

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  exam_board public.exam_board not null,
  subject_id uuid not null,
  topic_id uuid not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (topic_id, subject_id) references public.topics(id, subject_id) on delete restrict,
  foreign key (subject_id, exam_board) references public.subjects(id, exam_board) on delete restrict,
  unique (id, subject_id)
);

create table public.question_versions (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  version_no integer not null check (version_no > 0),
  author_id uuid not null references auth.users(id) on delete restrict,
  status public.content_status not null default 'draft',
  question_type text not null check (question_type in ('single_choice','numeric','short_answer')),
  stem jsonb not null,
  marks smallint not null default 1 check (marks between 1 and 10),
  difficulty smallint check (difficulty between 1 and 5),
  explanation jsonb not null default '{}'::jsonb,
  provenance jsonb not null default '{}'::jsonb check (jsonb_typeof(provenance) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  decided_at timestamptz,
  published_at timestamptz,
  unique (question_id, version_no),
  unique (id, question_id)
);
create unique index question_one_published on public.question_versions(question_id) where status = 'published';
create trigger question_versions_immutable before update or delete on public.question_versions
  for each row execute function private.guard_version_immutable();

create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_version_id uuid not null references public.question_versions(id) on delete cascade,
  label text not null check (label ~ '^[A-Z]$'),
  body jsonb not null,
  position smallint not null check (position between 0 and 9),
  unique (question_version_id, label),
  unique (question_version_id, position),
  unique (id, question_version_id)
);

-- Keys live in a private schema. No client role can read this table.
create table private.question_keys (
  question_version_id uuid primary key references public.question_versions(id) on delete cascade,
  correct_option_id uuid,
  accepted_answer jsonb,
  check (num_nonnulls(correct_option_id, accepted_answer) = 1),
  foreign key (correct_option_id, question_version_id)
    references public.question_options(id, question_version_id) on delete restrict
);
revoke all on private.question_keys from public, anon, authenticated;

-- Options and keys are editable only while the version is a draft or was returned for revision.
create function private.assert_version_editable(p_version uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.question_versions v where v.id = p_version and v.status in ('draft','revision_requested')) then
    raise exception 'version is not editable' using errcode = '42501';
  end if;
end $$;

create function private.guard_option_edit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_version_editable(coalesce(new.question_version_id, old.question_version_id));
  return coalesce(new, old);
end $$;
create trigger question_options_editable before insert or update or delete on public.question_options
  for each row execute function private.guard_option_edit();

create function private.guard_key_edit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_version_editable(coalesce(new.question_version_id, old.question_version_id));
  return coalesce(new, old);
end $$;
create trigger question_keys_editable before insert or update or delete on private.question_keys
  for each row execute function private.guard_key_edit();

-- Quality control runs are written by the pipeline (service role). Passing is required before approval.
create table public.question_qc_runs (
  id uuid primary key default gen_random_uuid(),
  question_version_id uuid not null references public.question_versions(id) on delete cascade,
  checks jsonb not null default '{}'::jsonb check (jsonb_typeof(checks) = 'object'),
  result text not null check (result in ('passed','failed','needs_human')),
  verifier_provider text check (verifier_provider in ('anthropic','openai','google_gemini','deepseek')),
  created_at timestamptz not null default now()
);

-- Content review log. Exactly one of the three version columns is set per row.
create table public.content_review_events (
  id bigint generated always as identity primary key,
  lesson_version_id uuid references public.lesson_versions(id) on delete restrict,
  resource_version_id uuid references public.resource_versions(id) on delete restrict,
  question_version_id uuid references public.question_versions(id) on delete restrict,
  actor_id uuid not null references auth.users(id) on delete restrict,
  from_status public.content_status not null,
  to_status public.content_status not null,
  note text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  check (num_nonnulls(lesson_version_id, resource_version_id, question_version_id) = 1)
);
create trigger content_review_append_only before update or delete on public.content_review_events
  for each row execute function private.reject_mutation();

-- Import pipeline (service role writes). Failures are isolated per item.
create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  file_asset_id uuid not null references public.file_assets(id) on delete restrict,
  exam_board public.exam_board not null,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  status text not null default 'queued' check (status in ('queued','processing','completed','partially_failed','failed')),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table public.import_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.import_batches(id) on delete cascade,
  page_ref integer check (page_ref is null or page_ref > 0),
  status text not null default 'extracted' check (status in ('extracted','failed','quarantined','converted')),
  attempts smallint not null default 0 check (attempts >= 0),
  raw_extract jsonb not null default '{}'::jsonb,
  error_summary text check (error_summary is null or char_length(error_summary) <= 500),
  question_version_id uuid references public.question_versions(id) on delete set null
);

create table public.duplicate_candidates (
  id uuid primary key default gen_random_uuid(),
  question_version_a uuid not null references public.question_versions(id) on delete cascade,
  question_version_b uuid not null references public.question_versions(id) on delete cascade,
  match_type text not null check (match_type in ('exact','near','semantic','answer','image')),
  score numeric(4,3) not null check (score between 0 and 1),
  status text not null default 'open' check (status in ('open','same','distinct','merged')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  check (question_version_a < question_version_b)
);

-- Authoring functions ---------------------------------------------------------------
create function public.create_question(p_exam_board public.exam_board, p_subject uuid, p_topic uuid,
  p_question_type text, p_stem jsonb, p_marks smallint, p_difficulty smallint,
  p_explanation jsonb, p_provenance jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_question uuid; v_version uuid;
begin
  if not private.is_author_role() or private.is_sanctioned((select auth.uid()), 'account') then
    raise exception 'authoring role required' using errcode = '42501';
  end if;
  insert into public.questions(exam_board, subject_id, topic_id, created_by)
  values (p_exam_board, p_subject, p_topic, (select auth.uid())) returning id into v_question;
  insert into public.question_versions(question_id, version_no, author_id, question_type, stem, marks, difficulty, explanation, provenance)
  values (v_question, 1, (select auth.uid()), p_question_type, p_stem, p_marks, p_difficulty, p_explanation, p_provenance)
  returning id into v_version;
  return v_version;
end $$;

create function public.set_question_options(p_version uuid, p_options jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.question_versions v where v.id = p_version and v.author_id = (select auth.uid())) then
    raise exception 'not the author' using errcode = '42501';
  end if;
  perform private.assert_version_editable(p_version);
  delete from public.question_options where question_version_id = p_version;
  insert into public.question_options(question_version_id, label, body, position)
  select p_version, o.value ->> 'label', o.value -> 'body', (o.ordinality - 1)::smallint
  from jsonb_array_elements(p_options) with ordinality as o(value, ordinality);
end $$;

create function public.set_question_key(p_version uuid, p_correct_label text, p_accepted jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_option uuid;
begin
  if not exists (select 1 from public.question_versions v where v.id = p_version and v.author_id = (select auth.uid())) then
    raise exception 'not the author' using errcode = '42501';
  end if;
  select id into v_option from public.question_options where question_version_id = p_version and label = p_correct_label;
  insert into private.question_keys(question_version_id, correct_option_id, accepted_answer)
  values (p_version, v_option, p_accepted)
  on conflict (question_version_id) do update
    set correct_option_id = excluded.correct_option_id, accepted_answer = excluded.accepted_answer;
end $$;

-- Status transitions. Every change goes through here so the rules and the log stay together.
create function private.content_transition_allowed(p_from public.content_status, p_to public.content_status,
  p_owner boolean, p_reviewer boolean, p_publisher boolean)
returns boolean language sql immutable set search_path = '' as $$
  select case
    when p_from = 'draft' and p_to = 'submitted' then p_owner
    when p_from = 'revision_requested' and p_to = 'draft' then p_owner
    when p_from = 'submitted' and p_to in ('under_review','rejected') then p_reviewer
    when p_from = 'under_review' and p_to in ('approved','revision_requested','rejected') then p_reviewer
    when p_from = 'approved' and p_to = 'published' then p_publisher
    when p_from = 'published' and p_to = 'retired' then p_publisher
    else false
  end
$$;

create function public.transition_content(p_kind text, p_version_id uuid, p_to public.content_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_from public.content_status; v_author uuid; v_parent uuid; v_file uuid; v_file_status public.file_scan_status;
  v_owner boolean; v_reviewer boolean; v_publisher boolean; v_last_qc text;
begin
  if p_kind not in ('lesson','resource','question') then raise exception 'unknown content kind' using errcode = '22023'; end if;

  if p_kind = 'lesson' then
    select status, author_id, lesson_id into v_from, v_author, v_parent from public.lesson_versions where id = p_version_id for update;
  elsif p_kind = 'resource' then
    select status, author_id, resource_id, file_asset_id into v_from, v_author, v_parent, v_file
      from public.resource_versions where id = p_version_id for update;
  else
    select status, author_id, question_id into v_from, v_author, v_parent from public.question_versions where id = p_version_id for update;
  end if;
  if v_from is null then raise exception 'version not found' using errcode = 'P0002'; end if;

  v_owner := v_author = (select auth.uid());
  v_reviewer := private.can('review_content') and not v_owner;
  v_publisher := private.can('publish_content') and not v_owner;
  if not private.content_transition_allowed(v_from, p_to, v_owner, v_reviewer, v_publisher) then
    raise exception 'transition from % to % is not allowed for this user', v_from, p_to using errcode = '42501';
  end if;

  if p_kind = 'resource' and p_to = 'submitted' then
    select scan_status into v_file_status from public.file_assets where id = v_file;
    if v_file_status <> 'clean' then raise exception 'file must pass malware scanning first' using errcode = '42501'; end if;
  end if;
  if p_kind = 'question' and p_to = 'submitted' then
    if not exists (select 1 from private.question_keys k where k.question_version_id = p_version_id) then
      raise exception 'answer key is required before submission' using errcode = '22023';
    end if;
  end if;
  if p_kind = 'question' and p_to = 'approved' then
    select result into v_last_qc from public.question_qc_runs
      where question_version_id = p_version_id order by created_at desc limit 1;
    if v_last_qc is distinct from 'passed' then
      raise exception 'latest quality control run must pass before approval' using errcode = '42501';
    end if;
  end if;

  -- Publishing retires the previous published version first, so the partial unique index holds.
  if p_to = 'published' then
    if p_kind = 'lesson' then
      update public.lesson_versions set status = 'retired' where lesson_id = v_parent and status = 'published';
    elsif p_kind = 'resource' then
      update public.resource_versions set status = 'retired' where resource_id = v_parent and status = 'published';
    else
      update public.question_versions set status = 'retired' where question_id = v_parent and status = 'published';
    end if;
  end if;

  if p_kind = 'lesson' then
    update public.lesson_versions set status = p_to,
      submitted_at = case when p_to = 'submitted' then now() else submitted_at end,
      decided_at = case when p_to in ('approved','rejected','revision_requested') then now() else decided_at end,
      published_at = case when p_to = 'published' then now() else published_at end
    where id = p_version_id;
  elsif p_kind = 'resource' then
    update public.resource_versions set status = p_to,
      submitted_at = case when p_to = 'submitted' then now() else submitted_at end,
      decided_at = case when p_to in ('approved','rejected','revision_requested') then now() else decided_at end,
      published_at = case when p_to = 'published' then now() else published_at end
    where id = p_version_id;
  else
    update public.question_versions set status = p_to,
      submitted_at = case when p_to = 'submitted' then now() else submitted_at end,
      decided_at = case when p_to in ('approved','rejected','revision_requested') then now() else decided_at end,
      published_at = case when p_to = 'published' then now() else published_at end
    where id = p_version_id;
  end if;

  insert into public.content_review_events(lesson_version_id, resource_version_id, question_version_id,
    actor_id, from_status, to_status, note)
  values (
    case when p_kind = 'lesson' then p_version_id end,
    case when p_kind = 'resource' then p_version_id end,
    case when p_kind = 'question' then p_version_id end,
    (select auth.uid()), v_from, p_to, p_note);
  perform private.audit('content_transition', p_kind, p_version_id::text, 'success',
    jsonb_build_object('from', v_from, 'to', p_to));
end $$;

-- Practice: graded once per question per student. Repeat attempts return the stored result.
create table public.practice_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_version_id uuid not null references public.question_versions(id) on delete restrict,
  option_id uuid not null,
  is_correct boolean not null,
  answered_at timestamptz not null default now(),
  unique (user_id, question_version_id),
  foreign key (option_id, question_version_id) references public.question_options(id, question_version_id)
);

create table public.mistakes (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_version_id uuid not null references public.question_versions(id) on delete restrict,
  times_wrong integer not null default 1 check (times_wrong >= 1),
  last_wrong_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open','revising','understood')),
  next_review_at timestamptz,
  primary key (user_id, question_version_id)
);

create function private.record_mistake(p_user uuid, p_version uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.mistakes(user_id, question_version_id, times_wrong, last_wrong_at, status, next_review_at)
  values (p_user, p_version, 1, now(), 'open', now() + interval '1 day')
  on conflict (user_id, question_version_id) do update
    set times_wrong = public.mistakes.times_wrong + 1, last_wrong_at = now(), status = 'open',
        next_review_at = now() + interval '1 day'
$$;

create function public.submit_practice_answer(p_version uuid, p_option uuid)
returns table(is_correct boolean, explanation jsonb)
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_correct boolean; v_existing public.practice_answers%rowtype; v_explain jsonb;
begin
  if v_user is null or private.is_sanctioned(v_user, 'account') then raise exception 'not permitted' using errcode = '42501'; end if;
  if not exists (select 1 from public.question_versions v where v.id = p_version and v.status = 'published') then
    raise exception 'question not available' using errcode = '42501';
  end if;
  select * into v_existing from public.practice_answers where user_id = v_user and question_version_id = p_version;
  if found then
    select q.explanation into v_explain from public.question_versions q where q.id = p_version;
    return query select v_existing.is_correct, v_explain;
    return;
  end if;

  select (k.correct_option_id = p_option) into v_correct
    from private.question_keys k where k.question_version_id = p_version;
  if v_correct is null then raise exception 'question has no scoring key' using errcode = '22023'; end if;

  insert into public.practice_answers(user_id, question_version_id, option_id, is_correct)
  values (v_user, p_version, p_option, v_correct);
  if not v_correct then perform private.record_mistake(v_user, p_version); end if;

  select q.explanation into v_explain from public.question_versions q where q.id = p_version;
  return query select v_correct, v_explain;
end $$;

create function public.get_practice_questions(p_subject uuid, p_topic uuid, p_count integer)
returns table(question_version_id uuid, stem jsonb, question_type text, marks smallint, options jsonb)
language sql stable security definer set search_path = '' as $$
  select v.id, v.stem, v.question_type, v.marks,
         (select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'body', o.body) order by o.position)
            from public.question_options o where o.question_version_id = v.id)
  from public.question_versions v join public.questions q on q.id = v.question_id
  where v.status = 'published' and q.subject_id = p_subject
    and (p_topic is null or q.topic_id = p_topic)
  order by random()
  limit least(greatest(p_count, 1), 50)
$$;

-- Exams -----------------------------------------------------------------------------
-- Official rules must be verified against a dated source before a blueprint can be published.
create table public.exam_blueprints (
  id uuid primary key default gen_random_uuid(),
  exam_board public.exam_board not null,
  name text not null check (char_length(name) between 1 and 200),
  academic_year smallint not null check (academic_year between 2000 and 2100),
  duration_seconds integer not null check (duration_seconds between 60 and 21600),
  item_count smallint not null check (item_count between 1 and 200),
  rules jsonb not null default '{}'::jsonb check (jsonb_typeof(rules) = 'object'),
  source_ref text not null check (char_length(source_ref) between 1 and 500),
  verified_on date not null,
  status public.content_status not null default 'draft'
);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  blueprint_id uuid not null references public.exam_blueprints(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 200),
  duration_seconds integer not null check (duration_seconds between 60 and 21600),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  attempt_limit smallint not null default 1 check (attempt_limit between 1 and 5),
  results_release text not null default 'after_window' check (results_release in ('immediate','after_window')),
  results_released_at timestamptz,
  status public.content_status not null default 'draft',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.exam_items (
  exam_id uuid not null references public.exams(id) on delete cascade,
  question_version_id uuid not null references public.question_versions(id) on delete restrict,
  position smallint not null check (position >= 0),
  marks smallint not null check (marks between 1 and 10),
  primary key (exam_id, question_version_id),
  unique (exam_id, position)
);

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  attempt_no smallint not null check (attempt_no >= 1),
  status public.attempt_status not null default 'in_progress',
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  score numeric(7,2),
  max_score numeric(7,2),
  unique (exam_id, user_id, attempt_no),
  unique (id, exam_id),
  check (deadline_at > started_at),
  check ((status = 'in_progress') = (submitted_at is null))
);
create unique index exam_one_open_attempt on public.exam_attempts(exam_id, user_id) where status = 'in_progress';

create table public.exam_responses (
  attempt_id uuid not null,
  exam_id uuid not null,
  question_version_id uuid not null,
  option_id uuid,
  answer_value jsonb,
  flagged boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (attempt_id, question_version_id),
  foreign key (attempt_id, exam_id) references public.exam_attempts(id, exam_id) on delete cascade,
  foreign key (exam_id, question_version_id) references public.exam_items(exam_id, question_version_id) on delete restrict,
  foreign key (option_id, question_version_id) references public.question_options(id, question_version_id) on delete restrict,
  check (num_nonnulls(option_id, answer_value) <= 1)
);

create function private.finalize_attempt(p_attempt uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.exam_attempts%rowtype; v_score numeric; v_max numeric;
begin
  select * into a from public.exam_attempts where id = p_attempt for update;
  if not found or a.status <> 'in_progress' then return; end if;

  select coalesce(sum(case
           when k.correct_option_id is not null and r.option_id = k.correct_option_id then i.marks
           when k.accepted_answer is not null and r.answer_value = k.accepted_answer then i.marks
           else 0 end), 0),
         coalesce(sum(i.marks), 0)
    into v_score, v_max
    from public.exam_items i
    join private.question_keys k on k.question_version_id = i.question_version_id
    left join public.exam_responses r on r.attempt_id = a.id and r.question_version_id = i.question_version_id
    where i.exam_id = a.exam_id;

  update public.exam_attempts
    set status = case when now() > deadline_at then 'timed_out' else 'submitted' end,
        submitted_at = now(), score = v_score, max_score = v_max
    where id = a.id;

  insert into public.mistakes(user_id, question_version_id, times_wrong, last_wrong_at, status, next_review_at)
  select a.user_id, i.question_version_id, 1, now(), 'open', now() + interval '1 day'
  from public.exam_items i
  join private.question_keys k on k.question_version_id = i.question_version_id
  left join public.exam_responses r on r.attempt_id = a.id and r.question_version_id = i.question_version_id
  where i.exam_id = a.exam_id
    and not ((k.correct_option_id is not null and r.option_id = k.correct_option_id)
          or (k.accepted_answer is not null and r.answer_value = k.accepted_answer))
    and r.question_version_id is not null
  on conflict (user_id, question_version_id) do update
    set times_wrong = public.mistakes.times_wrong + 1, last_wrong_at = now(), status = 'open',
        next_review_at = now() + interval '1 day';
end $$;

create function public.start_exam_attempt(p_exam uuid) returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); e public.exams%rowtype; a public.exam_attempts%rowtype; v_no smallint; v_deadline timestamptz;
begin
  if v_user is null or private.is_sanctioned(v_user, 'account') then raise exception 'not permitted' using errcode = '42501'; end if;
  select * into e from public.exams where id = p_exam and status = 'published';
  if not found or now() < e.starts_at or now() >= e.ends_at then raise exception 'exam is not open' using errcode = '42501'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_exam::text || v_user::text, 0));
  select * into a from public.exam_attempts where exam_id = p_exam and user_id = v_user and status = 'in_progress';
  if found and a.deadline_at > now() then return a; end if;
  if found then perform private.finalize_attempt(a.id); end if;

  select count(*) + 1 into v_no from public.exam_attempts where exam_id = p_exam and user_id = v_user;
  if v_no > e.attempt_limit then raise exception 'attempt limit reached' using errcode = '42501'; end if;

  v_deadline := least(now() + make_interval(secs => e.duration_seconds), e.ends_at);
  insert into public.exam_attempts(exam_id, user_id, attempt_no, started_at, deadline_at)
  values (p_exam, v_user, v_no, now(), v_deadline) returning * into a;
  return a;
end $$;

create function public.save_exam_response(p_attempt uuid, p_question uuid, p_option uuid, p_answer jsonb, p_flagged boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.exam_attempts%rowtype;
begin
  select * into a from public.exam_attempts where id = p_attempt and user_id = (select auth.uid()) for share;
  if not found or a.status <> 'in_progress' or now() >= a.deadline_at then
    raise exception 'attempt is closed' using errcode = '42501';
  end if;
  insert into public.exam_responses(attempt_id, exam_id, question_version_id, option_id, answer_value, flagged, updated_at)
  values (a.id, a.exam_id, p_question, p_option, p_answer, coalesce(p_flagged, false), now())
  on conflict (attempt_id, question_version_id) do update
    set option_id = excluded.option_id, answer_value = excluded.answer_value,
        flagged = excluded.flagged, updated_at = now();
end $$;

create function public.submit_exam_attempt(p_attempt uuid) returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare a public.exam_attempts%rowtype;
begin
  if not exists (select 1 from public.exam_attempts x where x.id = p_attempt and x.user_id = (select auth.uid())) then
    raise exception 'attempt not found' using errcode = '42501';
  end if;
  perform private.finalize_attempt(p_attempt);
  select * into a from public.exam_attempts where id = p_attempt;
  return a;
end $$;

-- Scheduled by pg_cron every minute. Not callable by clients.
create function public.expire_exam_attempts() returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0;
begin
  for r in select id from public.exam_attempts where status = 'in_progress' and deadline_at <= now() loop
    perform private.finalize_attempt(r.id); n := n + 1;
  end loop;
  return n;
end $$;

create function public.get_my_exam_result(p_attempt uuid)
returns table(question_version_id uuid, selected_option_id uuid, correct_option_id uuid, accepted_answer jsonb, explanation jsonb, earned numeric)
language plpgsql security definer set search_path = '' as $$
declare a public.exam_attempts%rowtype; e public.exams%rowtype;
begin
  select * into a from public.exam_attempts where id = p_attempt and user_id = (select auth.uid());
  if not found or a.status = 'in_progress' then raise exception 'result not available' using errcode = '42501'; end if;
  select * into e from public.exams where id = a.exam_id;
  if not ((e.results_release = 'immediate') or (e.results_released_at is not null and e.results_released_at <= now())) then
    raise exception 'results are not yet released' using errcode = '42501';
  end if;
  return query
    select i.question_version_id, r.option_id, k.correct_option_id, k.accepted_answer, v.explanation,
           case when (k.correct_option_id is not null and r.option_id = k.correct_option_id)
                  or (k.accepted_answer is not null and r.answer_value = k.accepted_answer) then i.marks else 0 end::numeric
    from public.exam_items i
    join private.question_keys k on k.question_version_id = i.question_version_id
    join public.question_versions v on v.id = i.question_version_id
    left join public.exam_responses r on r.attempt_id = a.id and r.question_version_id = i.question_version_id
    where i.exam_id = a.exam_id
    order by i.position;
end $$;

-- Row level security and grants -----------------------------------------------------
alter table public.questions enable row level security;
alter table public.question_versions enable row level security;
alter table public.question_options enable row level security;
alter table public.question_qc_runs enable row level security;
alter table public.content_review_events enable row level security;
alter table public.import_batches enable row level security;
alter table public.import_items enable row level security;
alter table public.duplicate_candidates enable row level security;
alter table public.practice_answers enable row level security;
alter table public.mistakes enable row level security;
alter table public.exam_blueprints enable row level security;
alter table public.exams enable row level security;
alter table public.exam_items enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_responses enable row level security;

grant select on public.questions to authenticated;
create policy questions_read on public.questions for select to authenticated
  using (exists (select 1 from public.question_versions v where v.question_id = id and v.status = 'published')
         or created_by = (select auth.uid()) or private.can('review_content'));

grant select on public.question_versions to authenticated;
grant update (stem, marks, difficulty, explanation, provenance) on public.question_versions to authenticated;
create policy question_versions_read on public.question_versions for select to authenticated
  using (status = 'published' or author_id = (select auth.uid()) or private.can('review_content'));
create policy question_versions_edit_draft on public.question_versions for update to authenticated
  using (author_id = (select auth.uid()) and status in ('draft','revision_requested'))
  with check (author_id = (select auth.uid()) and status in ('draft','revision_requested'));

grant select on public.question_options to authenticated;
create policy question_options_read on public.question_options for select to authenticated
  using (exists (select 1 from public.question_versions v where v.id = question_version_id
          and (v.status = 'published' or v.author_id = (select auth.uid()) or private.can('review_content'))));

grant select on public.question_qc_runs to authenticated;
create policy qc_read on public.question_qc_runs for select to authenticated using (private.can('review_content'));

grant select on public.content_review_events to authenticated;
create policy review_events_read on public.content_review_events for select to authenticated using (private.can('review_content') or actor_id = (select auth.uid()));

grant select on public.import_batches to authenticated;
create policy import_batches_own on public.import_batches for select to authenticated using (uploaded_by = (select auth.uid()));
grant select on public.import_items to authenticated;
create policy import_items_own on public.import_items for select to authenticated
  using (exists (select 1 from public.import_batches b where b.id = batch_id and b.uploaded_by = (select auth.uid())));

grant select on public.duplicate_candidates to authenticated;
create policy duplicates_review on public.duplicate_candidates for select to authenticated using (private.can('review_content'));

grant select on public.practice_answers to authenticated;
create policy practice_answers_own on public.practice_answers for select to authenticated using (user_id = (select auth.uid()));
grant select on public.mistakes to authenticated;
create policy mistakes_own on public.mistakes for select to authenticated using (user_id = (select auth.uid()));
grant update (status, next_review_at) on public.mistakes to authenticated;
create policy mistakes_own_update on public.mistakes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.exam_blueprints to authenticated;
create policy blueprints_read on public.exam_blueprints for select to authenticated
  using (status = 'published' or private.can('manage_academic'));

grant select on public.exams to authenticated;
create policy exams_read on public.exams for select to authenticated
  using (status = 'published' or private.can('manage_academic'));

grant select on public.exam_items to authenticated;
create policy exam_items_read on public.exam_items for select to authenticated
  using (exists (select 1 from public.exams e where e.id = exam_id and e.status = 'published'));

grant select on public.exam_attempts to authenticated;
create policy attempts_own on public.exam_attempts for select to authenticated using (user_id = (select auth.uid()));

grant select on public.exam_responses to authenticated;
create policy exam_responses_own on public.exam_responses for select to authenticated
  using (exists (select 1 from public.exam_attempts a where a.id = attempt_id and a.user_id = (select auth.uid())));

grant execute on function public.create_question(public.exam_board, uuid, uuid, text, jsonb, smallint, smallint, jsonb, jsonb) to authenticated;
grant execute on function public.set_question_options(uuid, jsonb) to authenticated;
grant execute on function public.set_question_key(uuid, text, jsonb) to authenticated;
grant execute on function public.transition_content(text, uuid, public.content_status, text) to authenticated;
grant execute on function public.submit_practice_answer(uuid, uuid) to authenticated;
grant execute on function public.get_practice_questions(uuid, uuid, integer) to authenticated;
grant execute on function public.start_exam_attempt(uuid) to authenticated;
grant execute on function public.save_exam_response(uuid, uuid, uuid, jsonb, boolean) to authenticated;
grant execute on function public.submit_exam_attempt(uuid) to authenticated;
grant execute on function public.get_my_exam_result(uuid) to authenticated;
revoke execute on function public.expire_exam_attempts() from public, anon, authenticated;
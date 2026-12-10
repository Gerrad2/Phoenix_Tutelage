-- ============================================================
-- TEST FIXTURES ONLY. Run in the DISPOSABLE test project.
-- Creates fixed-ID test data for the manual timing tests.
-- Refuses to run if real accounts exist or fixtures already exist.
-- To remove everything afterwards: delete the test project.
-- ============================================================

begin;

-- Guard 1: refuse if any non-test account exists
do $$
begin
  if exists (select 1 from public.auth_users where email not like '%.example.test') then
    raise exception 'REFUSED: real accounts exist in this project';
  end if;
  if exists (select 1 from public.auth_users where id = '00000000-0000-0000-0000-000000000001') then
    raise exception 'REFUSED: test fixtures already exist; delete the project and start again';
  end if;
end $$;

-- ------------------------------------------------------------
-- 1. Users: 0001 main admin, 0002 verified student,
--    0003 pending student, 0004 second main admin (proposer)
-- ------------------------------------------------------------
insert into public.auth_users (id, email, email_verified_at, status) values
  ('00000000-0000-0000-0000-000000000001', 'test-admin@example.test',   now(), 'active'),
  ('00000000-0000-0000-0000-000000000002', 'test-student@example.test', now(), 'active'),
  ('00000000-0000-0000-0000-000000000003', 'test-pending@example.test', null, 'pending_verification'),
  ('00000000-0000-0000-0000-000000000004', 'test-admin2@example.test',  now(), 'active');

insert into public.auth_credentials (user_id, password_hash) values
  ('00000000-0000-0000-0000-000000000001', '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNo'),
  ('00000000-0000-0000-0000-000000000002', '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNo'),
  ('00000000-0000-0000-0000-000000000003', '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNo'),
  ('00000000-0000-0000-0000-000000000004', '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNo');

insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-0000-0000-000000000001', 'Test Admin'),
  ('00000000-0000-0000-0000-000000000002', 'Test Student'),
  ('00000000-0000-0000-0000-000000000003', 'Test Pending'),
  ('00000000-0000-0000-0000-000000000004', 'Test Admin 2');

insert into public.user_roles (user_id, role_name, reason) values
  ('00000000-0000-0000-0000-000000000001', 'main_admin', 'test fixture'),
  ('00000000-0000-0000-0000-000000000004', 'main_admin', 'test fixture'),
  ('00000000-0000-0000-0000-000000000002', 'student',    'test fixture'),
  ('00000000-0000-0000-0000-000000000003', 'student',    'test fixture');

-- ------------------------------------------------------------
-- 2. Question: published, with key (0104 is the version)
-- ------------------------------------------------------------
insert into public.subjects (id, exam_board, code, name, is_active)
values ('00000000-0000-0000-0000-000000000101', 'jamb', 'test_maths', 'Test Maths', true);

insert into public.topics (id, subject_id, name, is_active)
values ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000101', 'Test Topic', true);

insert into public.questions (id, exam_board, subject_id, topic_id, created_by)
values ('00000000-0000-0000-0000-000000000103', 'jamb',
        '00000000-0000-0000-0000-000000000101',
        '00000000-0000-0000-0000-000000000102',
        '00000000-0000-0000-0000-000000000001');

insert into public.question_versions
  (id, question_id, version_no, author_id, status, question_type, stem, marks, explanation)
values ('00000000-0000-0000-0000-000000000104', '00000000-0000-0000-0000-000000000103',
        1, '00000000-0000-0000-0000-000000000001', 'draft', 'single_choice',
        '{"text":"2 + 2 = ?"}', 1, '{"text":"Two and two make four."}');

insert into public.question_options (id, question_version_id, label, body, position) values
  ('00000000-0000-0000-0000-000000000105', '00000000-0000-0000-0000-000000000104', 'A', '{"text":"3"}', 0),
  ('00000000-0000-0000-0000-000000000106', '00000000-0000-0000-0000-000000000104', 'B', '{"text":"4"}', 1);

insert into private.question_keys (question_version_id, correct_option_id, accepted_answer)
values ('00000000-0000-0000-0000-000000000104', '00000000-0000-0000-0000-000000000106', null);

update public.question_versions set status = 'published'
where id = '00000000-0000-0000-0000-000000000104';

-- ------------------------------------------------------------
-- 3. Exam: 60-second duration, open now, published
-- ------------------------------------------------------------
insert into public.exam_blueprints
  (id, exam_board, name, academic_year, duration_seconds, item_count, source_ref, verified_on, status)
values ('00000000-0000-0000-0000-000000000201', 'jamb', 'Test Blueprint', 2027, 60, 1,
        'test fixture', current_date, 'published');

insert into public.exams
  (id, blueprint_id, title, duration_seconds, starts_at, ends_at, attempt_limit,
   results_release, status, created_by)
values ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000201',
        'Test Exam (60 s)', 60, now() - interval '1 minute', now() + interval '1 day', 2,
        'immediate', 'draft', '00000000-0000-0000-0000-000000000001');

insert into public.exam_items (exam_id, question_version_id, position, marks)
values ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000104', 0, 1);

update public.exams set status = 'published'
where id = '00000000-0000-0000-0000-000000000202';

-- ------------------------------------------------------------
-- 4. Competition: approved type (proposed by 0004, approved by 0001),
--    short event (3 minutes), one item, scheduled
-- ------------------------------------------------------------
insert into public.competition_types
  (id, code, name, proposed_by, approved_by, approved_at, status)
values ('00000000-0000-0000-0000-000000000301', 'test_competition', 'Test Competition',
        '00000000-0000-0000-0000-000000000004',
        '00000000-0000-0000-0000-000000000001', now(), 'approved');

select set_config('auth.actor_id', '00000000-0000-0000-0000-000000000001', true);
select set_config('auth.actor_aal', '2', true);
select set_config('auth.actor_role', 'main_admin', true);

insert into public.competition_events
  (id, type_id, title, starts_at, ends_at, status, created_by)
values ('00000000-0000-0000-0000-000000000302', '00000000-0000-0000-0000-000000000301',
        'Test Event (3 min)', now() - interval '1 minute', now() + interval '3 minutes',
        'draft', '00000000-0000-0000-0000-000000000001');

insert into public.competition_items
  (event_id, position, question_version_id, round_format, base_points, time_allowed_seconds)
values ('00000000-0000-0000-0000-000000000302', 0,
        '00000000-0000-0000-0000-000000000104', 'rapid_fire', 10, 20);

select public.auth_schedule_competition_event('00000000-0000-0000-0000-000000000302');

-- ------------------------------------------------------------
-- 5. Study group: locked for the lock test (0401).
--    0001 owner, 0002 member.
-- ------------------------------------------------------------
insert into public.study_groups (id, name, visibility, status, created_by)
values ('00000000-0000-0000-0000-000000000401', 'Test Group', 'private', 'active',
        '00000000-0000-0000-0000-000000000001');

insert into public.group_memberships (group_id, user_id, member_role, status) values
  ('00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000001', 'owner',  'active'),
  ('00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000002', 'member', 'active');

select set_config('auth.actor_id', '00000000-0000-0000-0000-000000000001', true);
select public.auth_set_group_lock('00000000-0000-0000-0000-000000000401', true, 'test lock');

-- ------------------------------------------------------------
-- 6. Mission for tomorrow (Lagos date), for the wrong-day test
-- ------------------------------------------------------------
insert into public.missions (id, mission_date, title, status, created_by)
values ('00000000-0000-0000-0000-000000000501',
        (now() at time zone 'Africa/Lagos')::date + 1,
        'Test Mission (tomorrow)', 'published',
        '00000000-0000-0000-0000-000000000001');

commit;

-- ------------------------------------------------------------
-- Summary: fixture IDs for the tests
-- ------------------------------------------------------------
select 'exam' as item, '00000000-0000-0000-0000-000000000202' as id
union all select 'competition event', '00000000-0000-0000-0000-000000000302'
union all select 'verified student', '00000000-0000-0000-0000-000000000002'
union all select 'pending student',  '00000000-0000-0000-0000-000000000003'
union all select 'locked group',     '00000000-0000-0000-0000-000000000401'
union all select 'future mission',   '00000000-0000-0000-0000-000000000501';
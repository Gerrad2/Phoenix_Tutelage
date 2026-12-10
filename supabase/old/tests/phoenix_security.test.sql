begin;
select plan(24);

select ok((select relrowsecurity from pg_class where oid='public.exam_attempts'::regclass),'exam_attempts has RLS');
select ok((select relrowsecurity from pg_class where oid='public.exam_responses'::regclass),'exam_responses has RLS');
select ok((select relrowsecurity from pg_class where oid='public.xp_ledger'::regclass),'xp_ledger has RLS');
select ok((select relrowsecurity from pg_class where oid='public.data_sharing_consents'::regclass),'consents have RLS');
select ok((select relrowsecurity from pg_class where oid='public.ai_conversations'::regclass),'ai_conversations has RLS');
select ok((select relrowsecurity from pg_class where oid='public.ai_messages'::regclass),'ai_messages has RLS');
select ok((select relrowsecurity from pg_class where oid='public.ai_learning_memory'::regclass),'ai_learning_memory has RLS');

select ok(not has_table_privilege('authenticated','public.exam_attempts','UPDATE'),'students cannot update attempts');
select ok(not has_column_privilege('authenticated','public.exam_attempts','score','UPDATE'),'students cannot set score');
select ok(not has_column_privilege('authenticated','public.exam_attempts','status','UPDATE'),'students cannot set status');
select ok(has_function_privilege('authenticated','public.submit_exam_attempt(uuid)','EXECUTE'),'students can submit via function');
select ok(not has_function_privilege('anon','public.submit_exam_attempt(uuid)','EXECUTE'),'anon cannot submit');
select ok(not has_function_privilege('authenticated','public.expire_exam_attempts()','EXECUTE'),'students cannot run the timeout job');
select ok(not has_function_privilege('anon','public.expire_exam_attempts()','EXECUTE'),'anon cannot run the timeout job');

select ok(not has_table_privilege('authenticated','public.ai_messages','SELECT'),'clients cannot read ai_messages');
select ok(not exists(select 1 from pg_policies where schemaname='public' and tablename='ai_messages'),'ai_messages has no client policy');
select ok(not has_table_privilege('authenticated','public.xp_ledger','INSERT'),'clients cannot write XP');
select ok(not has_table_privilege('authenticated','public.data_sharing_consents','UPDATE'),'clients cannot rewrite consent history');
select ok(exists(select 1 from pg_trigger where tgrelid='public.xp_ledger'::regclass and tgname='xp_ledger_append_only' and not tgisinternal),'xp_ledger is append-only');

select ok(not has_table_privilege('authenticated','private.question_keys','SELECT'),'clients cannot read answer keys');
select ok(not has_schema_privilege('anon','private','USAGE'),'anon cannot use the private schema');
select ok((select not public from storage.buckets where id='phoenix-private'),'phoenix-private bucket is private');

select ok(not has_function_privilege('authenticated','public.purge_expired_ai_conversations()','EXECUTE'),'students cannot run the AI purge');
select ok(has_function_privilege('authenticated','public.delete_my_ai_conversation(uuid)','EXECUTE'),'students can delete their own conversation');

select * from finish();
rollback;
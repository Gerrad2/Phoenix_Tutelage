-- Gap fixes after review of migrations 01-05. Review before applying.

comment on table public.xp_ledger is
  'Server-written, append-only reward ledger. Backend use only. Never expose as a student-facing "XP & Levels" page or artificial levels (handover STD-32).';

comment on table public.ai_messages is
  'Server-only. Ciphertext only. RLS is enabled with no policy and no client grant, so only trusted server code (service_role) can read or write it.';

-- Retention: remove AI conversations past retention_until (messages cascade).
create function public.purge_expired_ai_conversations() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.ai_conversations where retention_until < now();
  get diagnostics n = row_count;
  return n;
end $$;

-- Student control: delete one of my own conversations (messages cascade).
create function public.delete_my_ai_conversation(p_conversation uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.ai_conversations
    where id = p_conversation and user_id = (select auth.uid());
  if not found then return false; end if;
  perform private.audit('ai_conversation_deleted', 'ai_conversations', p_conversation::text, 'success');
  return true;
end $$;

revoke execute on function public.purge_expired_ai_conversations() from public, anon, authenticated;
revoke execute on function public.delete_my_ai_conversation(uuid) from public, anon;
grant execute on function public.delete_my_ai_conversation(uuid) to authenticated;

-- Schedules (run once in the Supabase SQL editor after enabling the pg_cron extension).
-- select cron.schedule('expire-exam-attempts', '* * * * *', $$select public.expire_exam_attempts()$$);
-- select cron.schedule('purge-ai-conversations', '17 3 * * *', $$select public.purge_expired_ai_conversations()$$);
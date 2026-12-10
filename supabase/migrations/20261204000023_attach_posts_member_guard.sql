-- ============================================================
-- 20261204000023_attach_posts_member_guard.sql
-- Attaches the member and lock guard to posts, comments and reactions.
-- The guard function existed, but no trigger was attached to posts.
-- Runs after 20261204000022_fix_competition_finalize.sql.
-- Not yet tested.
-- ============================================================

begin;

drop trigger if exists posts_member_write on public.posts;
create trigger posts_member_write
  before insert on public.posts
  for each row execute function private.guard_member_write();

drop trigger if exists comments_member_write on public.comments;
create trigger comments_member_write
  before insert on public.comments
  for each row execute function private.guard_member_write();

drop trigger if exists post_reactions_member_write on public.post_reactions;
create trigger post_reactions_member_write
  before insert on public.post_reactions
  for each row execute function private.guard_member_write();

commit;
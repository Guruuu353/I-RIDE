alter table likes add column if not exists emoji text not null default '❤️' check(char_length(emoji)<=8);
alter table stories add column if not exists caption text check(char_length(caption)<=200);
revoke update on likes, posts from authenticated; grant update(emoji) on likes to authenticated; grant update(body) on posts to authenticated;
drop policy if exists u on likes; create policy u on likes for update using (user_id=auth.uid());
drop policy if exists edit_own on posts; create policy edit_own on posts for update using (author=auth.uid()) with check (author=auth.uid());
drop policy if exists admin_remove on trips; create policy admin_remove on trips for delete using (is_admin());
-- followers may reply to a current story
create or replace function can_message(other uuid) returns boolean language sql stable security definer set search_path=public as
$$ select not blocked_with(other) and (exists(select 1 from follows where follower=other and followed=auth.uid() and accepted)
 or exists(select 1 from messages where sender=other and recipient=auth.uid())
 or (exists(select 1 from follows where follower=auth.uid() and followed=other and accepted) and exists(select 1 from stories where user_id=other and created_at>now()-interval '24 hours'))) $$;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

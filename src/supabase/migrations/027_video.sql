alter table posts add column if not exists edits jsonb not null default '{}';
create table if not exists live_streams(user_id uuid primary key default auth.uid() references profiles on delete cascade,
 title text not null, audience text not null check(audience in('followers','public')), expires_at timestamptz not null);
alter table live_streams enable row level security;
drop policy if exists r on live_streams; create policy r on live_streams for select to authenticated using (user_id=auth.uid() or (expires_at>now() and not blocked_with(user_id)
 and (audience='public' or exists(select 1 from follows where followed=user_id and follower=auth.uid() and accepted))));
drop policy if exists d on live_streams; create policy d on live_streams for delete using (user_id=auth.uid() or is_admin());
grant select,delete on live_streams to authenticated; grant all on live_streams to service_role;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

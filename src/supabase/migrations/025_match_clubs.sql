alter table profiles add column if not exists interests text[] not null default '{}';
grant update(interests) on profiles to authenticated;
alter table clubs add column if not exists town text, add column if not exists category text, add column if not exists schedule text, add column if not exists rules text;
alter table messages add column if not exists read_at timestamptz;
drop policy if exists mark_read on messages; create policy mark_read on messages for update using (recipient=auth.uid()) with check (recipient=auth.uid());
revoke update on messages from authenticated; grant update(read_at) on messages to authenticated;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

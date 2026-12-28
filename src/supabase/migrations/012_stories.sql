create table if not exists stories(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references profiles on delete cascade,
 media text not null, created_at timestamptz not null default now());
alter table stories enable row level security;
drop policy if exists r on stories; create policy r on stories for select to authenticated using (user_id=auth.uid() or (created_at>now()-interval '24 hours' and not blocked_with(user_id)));
drop policy if exists i on stories; create policy i on stories for insert with check (user_id=auth.uid() and created_at>now()-interval '1 minute' and created_at<now()+interval '1 minute');
drop policy if exists d on stories; create policy d on stories for delete using (user_id=auth.uid() or is_admin());
grant select,insert,delete on stories to authenticated;
grant all on stories to service_role;
update storage.buckets set allowed_mime_types=array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'], file_size_limit=26214400 where id='media';
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

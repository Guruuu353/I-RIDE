alter table comments add column if not exists parent_id uuid references comments on delete cascade;
create table if not exists comment_likes(comment_id uuid references comments on delete cascade, user_id uuid default auth.uid() references profiles on delete cascade, primary key(comment_id,user_id));
create table if not exists trainers(user_id uuid primary key default auth.uid() references profiles on delete cascade, name text not null, phone text not null,
 area text not null, years int not null check(years between 0 and 60), price numeric(10,2) not null check(price>=0), verified boolean not null default false);
create table if not exists lesson_requests(id uuid primary key default gen_random_uuid(), trainer uuid not null references trainers on delete cascade,
 learner uuid not null default auth.uid() references profiles on delete cascade, phone text not null, note text not null,
 status text not null default 'pending' check(status in('pending','accepted','declined')), created_at timestamptz default now());
alter table comment_likes enable row level security;
alter table trainers enable row level security;
alter table lesson_requests enable row level security;
drop policy if exists r on comment_likes; create policy r on comment_likes for select to authenticated using (exists(select 1 from comments c where c.id=comment_id));
drop policy if exists own on comment_likes; create policy own on comment_likes for all using (user_id=auth.uid()) with check (user_id=auth.uid() and exists(select 1 from comments c where c.id=comment_id));
drop policy if exists r on trainers; create policy r on trainers for select to authenticated using ((verified and not blocked_with(user_id)) or user_id=auth.uid() or is_admin());
drop policy if exists i on trainers; create policy i on trainers for insert with check (user_id=auth.uid() and not verified);
drop policy if exists a on trainers; create policy a on trainers for update using (is_admin());
drop policy if exists d on trainers; create policy d on trainers for delete using (user_id=auth.uid() or is_admin());
drop policy if exists r on lesson_requests; create policy r on lesson_requests for select using (auth.uid() in (learner,trainer));
drop policy if exists i on lesson_requests; create policy i on lesson_requests for insert with check (learner=auth.uid() and status='pending' and not blocked_with(trainer));
drop policy if exists u on lesson_requests; create policy u on lesson_requests for update using (trainer=auth.uid());
grant select,insert,delete on comment_likes to authenticated;
grant select,insert,update,delete on trainers to authenticated;
grant select,insert on lesson_requests to authenticated;
revoke update on lesson_requests from authenticated; grant update(status) on lesson_requests to authenticated;
grant all on comment_likes, trainers, lesson_requests to service_role;
notify pgrst, 'reload schema';

create table if not exists shared_routes(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles on delete cascade,
 title text not null check(char_length(title) between 3 and 80), km numeric(8,2) not null, line jsonb not null, created_at timestamptz default now());
alter table shared_routes enable row level security;
drop policy if exists r on shared_routes; create policy r on shared_routes for select to authenticated using (can_see(owner) and not blocked_with(owner));
drop policy if exists i on shared_routes; create policy i on shared_routes for insert with check (owner=auth.uid());
drop policy if exists d on shared_routes; create policy d on shared_routes for delete using (owner=auth.uid() or is_admin());
grant select,insert,delete on shared_routes to authenticated; grant all on shared_routes to service_role;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

create table emergency_contacts(id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references profiles on delete cascade, name text not null, phone text not null);
alter table emergency_contacts enable row level security;
create policy own on emergency_contacts for all using (user_id=auth.uid()) with check (user_id=auth.uid());
grant select, insert, delete on emergency_contacts to authenticated;

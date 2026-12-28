create table rides(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references profiles on delete cascade,
 km numeric(8,2) not null, seconds int not null, max_kmh int not null, route jsonb not null default '[]', created_at timestamptz not null default now());
create table messages(id uuid primary key default gen_random_uuid(), sender uuid not null default auth.uid() references profiles on delete cascade,
 recipient uuid not null references profiles on delete cascade, body text not null check(char_length(body) between 1 and 2000), created_at timestamptz not null default now());
alter table rides enable row level security;
alter table messages enable row level security;
create policy own on rides for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy r on messages for select using (auth.uid() in (sender,recipient) and not blocked_with(case when sender=auth.uid() then recipient else sender end));
-- you can message someone who follows you, or who has written to you
create function can_message(other uuid) returns boolean language sql stable security definer set search_path=public as
$$ select not blocked_with(other) and (exists(select 1 from follows where follower=other and followed=auth.uid())
 or exists(select 1 from messages where sender=other and recipient=auth.uid())) $$;
create policy i on messages for insert with check (sender=auth.uid() and can_message(recipient));
grant select, insert, delete on rides to authenticated;
grant select, insert on messages to authenticated;

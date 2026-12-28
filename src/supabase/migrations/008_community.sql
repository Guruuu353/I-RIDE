create table clubs(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles on delete cascade,
 name text not null unique check(char_length(name) between 3 and 50), about text);
create table club_members(club_id uuid references clubs on delete cascade, user_id uuid default auth.uid() references profiles on delete cascade, primary key(club_id,user_id));
create table topics(id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references profiles on delete cascade,
 club_id uuid references clubs on delete cascade, category text not null, title text not null check(char_length(title)<=150),
 body text not null check(char_length(body)<=3000), created_at timestamptz default now());
create table replies(id uuid primary key default gen_random_uuid(), topic_id uuid not null references topics on delete cascade,
 author uuid not null default auth.uid() references profiles on delete cascade, body text not null check(char_length(body)<=2000), created_at timestamptz default now());
create table reviews(id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references profiles on delete cascade,
 make text not null, model text not null, rating int not null check(rating between 1 and 5), body text not null, unique(author,make,model));
create function is_member(c uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from club_members where club_id=c and user_id=auth.uid()) $$;
create function join_own_club() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into club_members(club_id,user_id) values(new.id,new.owner); return new; end $$;
create trigger own_member after insert on clubs for each row execute function join_own_club();
do $$ declare t text; begin foreach t in array array['clubs','club_members','topics','replies','reviews']
 loop execute format('alter table %I enable row level security',t);
 execute format('grant select,insert,delete on %I to authenticated',t); end loop; end $$;
create policy r on clubs for select to authenticated using (true);
create policy i on clubs for insert with check (owner=auth.uid());
create policy d on clubs for delete using (owner=auth.uid() or is_admin());
create policy r on club_members for select to authenticated using (true);
create policy i on club_members for insert with check (user_id=auth.uid());
create policy d on club_members for delete using (user_id=auth.uid());
create policy r on topics for select to authenticated using (not blocked_with(author) and (club_id is null or is_member(club_id) or is_admin()));
create policy i on topics for insert with check (author=auth.uid() and (club_id is null or is_member(club_id)));
create policy d on topics for delete using (author=auth.uid() or is_admin());
create policy r on replies for select to authenticated using (not blocked_with(author) and exists(select 1 from topics t where t.id=topic_id));
create policy i on replies for insert with check (author=auth.uid() and exists(select 1 from topics t where t.id=topic_id));
create policy d on replies for delete using (author=auth.uid() or is_admin());
create policy r on reviews for select to authenticated using (not blocked_with(author));
create policy i on reviews for insert with check (author=auth.uid());
create policy d on reviews for delete using (author=auth.uid() or is_admin());

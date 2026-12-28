alter table trips add column if not exists is_public boolean not null default false, add column if not exists deadline timestamptz,
 add column if not exists cover text, add column if not exists stops jsonb not null default '[]', add column if not exists club_id uuid references clubs on delete set null,
 add column if not exists fee numeric(10,2) not null default 0;
grant update(is_public,deadline,cover,stops,fee,notes) on trips to authenticated;
drop policy if exists open_trips on trips; create policy open_trips on trips for select to authenticated
 using ((is_public and not blocked_with(owner)) or (club_id is not null and is_member(club_id)));
drop policy if exists club_only on trips; create policy club_only on trips as restrictive for insert with check (club_id is null or is_member(club_id));
-- may this rider join: public or own club, before the deadline, with space left
create or replace function can_join(t uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from trips x where x.id=t and (x.is_public or (x.club_id is not null and is_member(x.club_id))) and not blocked_with(x.owner)
 and coalesce(x.deadline,x.starts_at)>now() and (x.max_riders is null or (select count(*) from trip_members m where m.trip_id=t and m.accepted)<x.max_riders)) $$;
drop policy if exists self_join on trip_members; create policy self_join on trip_members for insert with check (user_id=auth.uid() and accepted and can_join(trip_id));
create or replace function going(t trips) returns int language sql stable security definer set search_path=public as
$$ select count(*)::int from trip_members where trip_id=t.id and accepted $$;
create or replace function announce_trip() returns trigger language plpgsql security definer set search_path=public as
$$ begin if new.is_public then
 insert into notifications(user_id,actor,kind) select follower,new.owner,'trips' from follows where followed=new.owner and accepted
 on conflict (user_id,actor,kind,(coalesce(post_id,actor))) do update set read=false, created_at=now(); end if; return new; end $$;
create or replace trigger announce after insert on trips for each row execute function announce_trip();
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

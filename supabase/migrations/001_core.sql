-- I RIDE core schema (Supabase Postgres). No demo data.
create extension if not exists postgis;
create type plan as enum ('free','gold','platinum');
create type audience as enum ('trip','followers','public');

create table profiles(id uuid primary key references auth.users on delete cascade,
 username text unique, bio text, avatar_url text, is_admin boolean not null default false,
 created_at timestamptz default now());
create table subscriptions(user_id uuid primary key references profiles on delete cascade,
 plan plan not null default 'free', provider text, expires_at timestamptz);
create table payments(id uuid primary key default gen_random_uuid(), user_id uuid references profiles on delete set null,
 provider text not null, provider_ref text not null, amount numeric(12,2) not null, currency text not null,
 status text not null default 'pending', created_at timestamptz default now(), unique(provider,provider_ref));
create table follows(follower uuid references profiles on delete cascade, followed uuid references profiles on delete cascade,
 primary key(follower,followed), check(follower<>followed));
create table blocks(blocker uuid references profiles on delete cascade, blocked uuid references profiles on delete cascade,
 primary key(blocker,blocked));
create table posts(id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references profiles on delete cascade,
 body text check(char_length(body)<=3000), media text[] default '{}', followers_only boolean default false,
 hidden boolean default false, created_at timestamptz default now());
create index on posts(created_at desc);
create table likes(post_id uuid references posts on delete cascade, user_id uuid default auth.uid() references profiles on delete cascade,
 primary key(post_id,user_id));
create table comments(id uuid primary key default gen_random_uuid(), post_id uuid not null references posts on delete cascade,
 user_id uuid not null default auth.uid() references profiles on delete cascade, body text not null check(char_length(body)<=1000),
 created_at timestamptz default now());
create table bikes(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles on delete cascade,
 make text not null, model text not null, year int, cc int, mileage_km int default 0);
create table service_logs(id uuid primary key default gen_random_uuid(), bike_id uuid not null references bikes on delete cascade,
 done_on date not null, work text not null, cost numeric(12,2), next_due_km int);
create table places(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles,
 kind text not null check(kind in('shop','garage','repair','fuel')), name text not null, phone text,
 lat double precision not null check(lat between -90 and 90), lng double precision not null check(lng between -180 and 180),
 geo geography(point) generated always as (st_setsrid(st_makepoint(lng,lat),4326)::geography) stored,
 verified boolean not null default false);
create index on places using gist(geo);
create table listings(id uuid primary key default gen_random_uuid(), seller uuid not null default auth.uid() references profiles on delete cascade,
 title text not null, category text not null, price numeric(12,2) not null check(price>=0), currency text not null default 'KES',
 photos text[] default '{}', sold boolean default false, created_at timestamptz default now());
create table trips(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles on delete cascade,
 title text not null, starts_at timestamptz not null, dest_lat double precision, dest_lng double precision);
create table trip_members(trip_id uuid references trips on delete cascade, user_id uuid references profiles on delete cascade,
 accepted boolean not null default false, primary key(trip_id,user_id));
create table live_locations(user_id uuid primary key default auth.uid() references profiles on delete cascade,
 audience audience not null default 'trip', trip_id uuid references trips on delete cascade,
 lat double precision not null, lng double precision not null, expires_at timestamptz not null);
create table reports(id uuid primary key default gen_random_uuid(), reporter uuid not null default auth.uid() references profiles,
 target_type text not null, target_id uuid not null, reason text not null, status text default 'open', created_at timestamptz default now());
create table tickets(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references profiles,
 subject text not null, body text not null, status text default 'open', reply text, created_at timestamptz default now());

-- helpers
create function is_admin() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and is_admin) $$;
create function in_trip(t uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from trips where id=t and owner=auth.uid())
 or exists(select 1 from trip_members where trip_id=t and user_id=auth.uid() and accepted) $$;
create function blocked_with(u uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from blocks where (blocker=u and blocked=auth.uid()) or (blocked=u and blocker=auth.uid())) $$;
create function new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles(id) values(new.id); insert into subscriptions(user_id) values(new.id); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();
-- public broadcasts are blurred to about 1 km and capped at 2 hours
create function guard_live() returns trigger language plpgsql as
$$ begin new.expires_at := least(new.expires_at, now()+case when new.audience='public' then interval '2 hours' else interval '12 hours' end);
 if new.audience='public' then new.lat := round(new.lat::numeric,2); new.lng := round(new.lng::numeric,2); end if; return new; end $$;
create trigger live_guard before insert or update on live_locations for each row execute function guard_live();
create function nearby_places(p_lat float, p_lng float, p_km float default 10) returns setof places language sql stable as
$$ select * from places where verified and st_dwithin(geo, st_makepoint(p_lng,p_lat)::geography, p_km*1000)
 order by geo <-> st_makepoint(p_lng,p_lat)::geography limit 50 $$;

-- security: everything locked unless a policy allows it
do $$ declare t text; begin
 foreach t in array array['profiles','subscriptions','payments','follows','blocks','posts','likes','comments','bikes','service_logs','places','listings','trips','trip_members','live_locations','reports','tickets']
 loop execute format('alter table %I enable row level security',t); end loop; end $$;

create policy r on profiles for select to authenticated using (not blocked_with(id));
create policy u on profiles for update using (id=auth.uid());
revoke update on profiles from anon, authenticated; grant update(username,bio,avatar_url) on profiles to authenticated;
create policy r on subscriptions for select using (user_id=auth.uid() or is_admin());
create policy r on payments for select using (user_id=auth.uid() or is_admin());
create policy own on follows for all using (follower=auth.uid()) with check (follower=auth.uid() and not blocked_with(followed));
create policy own on blocks for all using (blocker=auth.uid()) with check (blocker=auth.uid());
create policy r on posts for select to authenticated using (author=auth.uid() or is_admin() or (not hidden and not blocked_with(author)
 and (not followers_only or exists(select 1 from follows f where f.followed=author and f.follower=auth.uid()))));
create policy i on posts for insert with check (author=auth.uid());
create policy d on posts for delete using (author=auth.uid() or is_admin());
create policy m on posts for update using (is_admin());
create policy r on likes for select to authenticated using (exists(select 1 from posts p where p.id=post_id));
create policy i on likes for insert with check (user_id=auth.uid() and exists(select 1 from posts p where p.id=post_id));
create policy d on likes for delete using (user_id=auth.uid());
create policy r on comments for select to authenticated using (not blocked_with(user_id) and exists(select 1 from posts p where p.id=post_id));
create policy i on comments for insert with check (user_id=auth.uid() and exists(select 1 from posts p where p.id=post_id));
create policy d on comments for delete using (user_id=auth.uid() or is_admin());
create policy own on bikes for all using (owner=auth.uid()) with check (owner=auth.uid());
create policy own on service_logs for all using (exists(select 1 from bikes b where b.id=bike_id and b.owner=auth.uid()))
 with check (exists(select 1 from bikes b where b.id=bike_id and b.owner=auth.uid()));
create policy r on places for select to authenticated using (verified or owner=auth.uid() or is_admin());
create policy i on places for insert with check (owner=auth.uid() and not verified);
create policy a on places for update using (is_admin());
create policy r on listings for select to authenticated using (not blocked_with(seller));
create policy own on listings for all using (seller=auth.uid() or is_admin()) with check (seller=auth.uid() or is_admin());
create policy r on trips for select using (owner=auth.uid() or exists(select 1 from trip_members m where m.trip_id=id and m.user_id=auth.uid()));
create policy own on trips for all using (owner=auth.uid()) with check (owner=auth.uid());
create function owns_trip(t uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from trips where id=t and owner=auth.uid()) $$;
create policy r on trip_members for select using (user_id=auth.uid() or in_trip(trip_id));
create policy invite on trip_members for insert with check (owns_trip(trip_id) and not accepted and not blocked_with(user_id));
create policy answer on trip_members for update using (user_id=auth.uid());
revoke update on trip_members from anon, authenticated; grant update(accepted) on trip_members to authenticated;
create policy leave on trip_members for delete using (user_id=auth.uid() or owns_trip(trip_id));
create policy r on live_locations for select to authenticated using (user_id=auth.uid() or (expires_at>now() and not blocked_with(user_id) and (
 audience='public' or (audience='trip' and in_trip(trip_id))
 or (audience='followers' and exists(select 1 from follows f where f.follower=live_locations.user_id and f.followed=auth.uid())))));
create policy own on live_locations for all using (user_id=auth.uid()) with check (user_id=auth.uid() and (trip_id is null or in_trip(trip_id)));
create policy i on reports for insert with check (reporter=auth.uid());
create policy a on reports for all using (is_admin());
create policy i on tickets for insert with check (user_id=auth.uid() and reply is null);
create policy r on tickets for select using (user_id=auth.uid() or is_admin());
create policy a on tickets for update using (is_admin());

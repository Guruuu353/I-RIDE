-- I RIDE core schema (Supabase Postgres). No demo data.
create extension if not exists postgis;
do $$ begin create type plan as enum ('free','gold','platinum'); exception when duplicate_object then null; end $$;
do $$ begin create type audience as enum ('trip','followers','public'); exception when duplicate_object then null; end $$;

create table if not exists profiles(id uuid primary key references auth.users on delete cascade,
 username text unique, bio text, avatar_url text, is_admin boolean not null default false,
 created_at timestamptz default now());
create table if not exists subscriptions(user_id uuid primary key references profiles on delete cascade,
 plan plan not null default 'free', provider text, expires_at timestamptz);
create table if not exists payments(id uuid primary key default gen_random_uuid(), user_id uuid references profiles on delete set null,
 provider text not null, provider_ref text not null, amount numeric(12,2) not null, currency text not null,
 status text not null default 'pending', created_at timestamptz default now(), unique(provider,provider_ref));
create table if not exists follows(follower uuid references profiles on delete cascade, followed uuid references profiles on delete cascade,
 primary key(follower,followed), check(follower<>followed));
create table if not exists blocks(blocker uuid references profiles on delete cascade, blocked uuid references profiles on delete cascade,
 primary key(blocker,blocked));
create table if not exists posts(id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references profiles on delete cascade,
 body text check(char_length(body)<=3000), media text[] default '{}', followers_only boolean default false,
 hidden boolean default false, created_at timestamptz default now());
create index if not exists posts_new on posts(created_at desc);
create table if not exists likes(post_id uuid references posts on delete cascade, user_id uuid default auth.uid() references profiles on delete cascade,
 primary key(post_id,user_id));
create table if not exists comments(id uuid primary key default gen_random_uuid(), post_id uuid not null references posts on delete cascade,
 user_id uuid not null default auth.uid() references profiles on delete cascade, body text not null check(char_length(body)<=1000),
 created_at timestamptz default now());
create table if not exists bikes(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles on delete cascade,
 make text not null, model text not null, year int, cc int, mileage_km int default 0);
create table if not exists service_logs(id uuid primary key default gen_random_uuid(), bike_id uuid not null references bikes on delete cascade,
 done_on date not null, work text not null, cost numeric(12,2), next_due_km int);
create table if not exists places(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles,
 kind text not null check(kind in('shop','garage','repair','fuel')), name text not null, phone text,
 lat double precision not null check(lat between -90 and 90), lng double precision not null check(lng between -180 and 180),
 geo geography(point) generated always as (st_setsrid(st_makepoint(lng,lat),4326)::geography) stored,
 verified boolean not null default false);
create index if not exists places_geo on places using gist(geo);
create table if not exists listings(id uuid primary key default gen_random_uuid(), seller uuid not null default auth.uid() references profiles on delete cascade,
 title text not null, category text not null, price numeric(12,2) not null check(price>=0), currency text not null default 'KES',
 photos text[] default '{}', sold boolean default false, created_at timestamptz default now());
create table if not exists trips(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles on delete cascade,
 title text not null, starts_at timestamptz not null, dest_lat double precision, dest_lng double precision);
create table if not exists trip_members(trip_id uuid references trips on delete cascade, user_id uuid references profiles on delete cascade,
 accepted boolean not null default false, primary key(trip_id,user_id));
create table if not exists live_locations(user_id uuid primary key default auth.uid() references profiles on delete cascade,
 audience audience not null default 'trip', trip_id uuid references trips on delete cascade,
 lat double precision not null, lng double precision not null, expires_at timestamptz not null);
create table if not exists reports(id uuid primary key default gen_random_uuid(), reporter uuid not null default auth.uid() references profiles,
 target_type text not null, target_id uuid not null, reason text not null, status text default 'open', created_at timestamptz default now());
create table if not exists tickets(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references profiles,
 subject text not null, body text not null, status text default 'open', reply text, created_at timestamptz default now());

-- helpers
create or replace function is_admin() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and is_admin) $$;
create or replace function in_trip(t uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from trips where id=t and owner=auth.uid())
 or exists(select 1 from trip_members where trip_id=t and user_id=auth.uid() and accepted) $$;
create or replace function blocked_with(u uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from blocks where (blocker=u and blocked=auth.uid()) or (blocked=u and blocker=auth.uid())) $$;
create or replace function new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles(id) values(new.id); insert into subscriptions(user_id) values(new.id); return new; end $$;
create or replace trigger on_signup after insert on auth.users for each row execute function new_user();
-- public broadcasts are blurred to about 1 km and capped at 2 hours
create or replace function guard_live() returns trigger language plpgsql as
$$ begin new.expires_at := least(new.expires_at, now()+case when new.audience='public' then interval '2 hours' else interval '12 hours' end);
 if new.audience='public' then new.lat := round(new.lat::numeric,2); new.lng := round(new.lng::numeric,2); end if; return new; end $$;
create or replace trigger live_guard before insert or update on live_locations for each row execute function guard_live();
create or replace function nearby_places(p_lat float, p_lng float, p_km float default 10) returns setof places language sql stable as
$$ select * from places where verified and st_dwithin(geo, st_makepoint(p_lng,p_lat)::geography, p_km*1000)
 order by geo <-> st_makepoint(p_lng,p_lat)::geography limit 50 $$;

-- security: everything locked unless a policy allows it
do $$ declare t text; begin
 foreach t in array array['profiles','subscriptions','payments','follows','blocks','posts','likes','comments','bikes','service_logs','places','listings','trips','trip_members','live_locations','reports','tickets']
 loop execute format('alter table %I enable row level security',t); end loop; end $$;

drop policy if exists r on profiles; create policy r on profiles for select to authenticated using (not blocked_with(id));
drop policy if exists u on profiles; create policy u on profiles for update using (id=auth.uid());
revoke update on profiles from anon, authenticated; grant update(username,bio,avatar_url) on profiles to authenticated;
drop policy if exists r on subscriptions; create policy r on subscriptions for select using (user_id=auth.uid() or is_admin());
drop policy if exists r on payments; create policy r on payments for select using (user_id=auth.uid() or is_admin());
drop policy if exists own on follows; create policy own on follows for all using (follower=auth.uid()) with check (follower=auth.uid() and not blocked_with(followed));
drop policy if exists own on blocks; create policy own on blocks for all using (blocker=auth.uid()) with check (blocker=auth.uid());
drop policy if exists r on posts; create policy r on posts for select to authenticated using (author=auth.uid() or is_admin() or (not hidden and not blocked_with(author)
 and (not followers_only or exists(select 1 from follows f where f.followed=author and f.follower=auth.uid()))));
drop policy if exists i on posts; create policy i on posts for insert with check (author=auth.uid());
drop policy if exists d on posts; create policy d on posts for delete using (author=auth.uid() or is_admin());
drop policy if exists m on posts; create policy m on posts for update using (is_admin());
drop policy if exists r on likes; create policy r on likes for select to authenticated using (exists(select 1 from posts p where p.id=post_id));
drop policy if exists i on likes; create policy i on likes for insert with check (user_id=auth.uid() and exists(select 1 from posts p where p.id=post_id));
drop policy if exists d on likes; create policy d on likes for delete using (user_id=auth.uid());
drop policy if exists r on comments; create policy r on comments for select to authenticated using (not blocked_with(user_id) and exists(select 1 from posts p where p.id=post_id));
drop policy if exists i on comments; create policy i on comments for insert with check (user_id=auth.uid() and exists(select 1 from posts p where p.id=post_id));
drop policy if exists d on comments; create policy d on comments for delete using (user_id=auth.uid() or is_admin());
drop policy if exists own on bikes; create policy own on bikes for all using (owner=auth.uid()) with check (owner=auth.uid());
drop policy if exists own on service_logs; create policy own on service_logs for all using (exists(select 1 from bikes b where b.id=bike_id and b.owner=auth.uid()))
 with check (exists(select 1 from bikes b where b.id=bike_id and b.owner=auth.uid()));
drop policy if exists r on places; create policy r on places for select to authenticated using (verified or owner=auth.uid() or is_admin());
drop policy if exists i on places; create policy i on places for insert with check (owner=auth.uid() and not verified);
drop policy if exists a on places; create policy a on places for update using (is_admin());
drop policy if exists r on listings; create policy r on listings for select to authenticated using (not blocked_with(seller));
drop policy if exists own on listings; create policy own on listings for all using (seller=auth.uid() or is_admin()) with check (seller=auth.uid() or is_admin());
drop policy if exists r on trips; create policy r on trips for select using (owner=auth.uid() or exists(select 1 from trip_members m where m.trip_id=id and m.user_id=auth.uid()));
drop policy if exists own on trips; create policy own on trips for all using (owner=auth.uid()) with check (owner=auth.uid());
create or replace function owns_trip(t uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from trips where id=t and owner=auth.uid()) $$;
drop policy if exists r on trip_members; create policy r on trip_members for select using (user_id=auth.uid() or in_trip(trip_id));
drop policy if exists invite on trip_members; create policy invite on trip_members for insert with check (owns_trip(trip_id) and not accepted and not blocked_with(user_id));
drop policy if exists answer on trip_members; create policy answer on trip_members for update using (user_id=auth.uid());
revoke update on trip_members from anon, authenticated; grant update(accepted) on trip_members to authenticated;
drop policy if exists leave on trip_members; create policy leave on trip_members for delete using (user_id=auth.uid() or owns_trip(trip_id));
drop policy if exists r on live_locations; create policy r on live_locations for select to authenticated using (user_id=auth.uid() or (expires_at>now() and not blocked_with(user_id) and (
 audience='public' or (audience='trip' and in_trip(trip_id))
 or (audience='followers' and exists(select 1 from follows f where f.follower=live_locations.user_id and f.followed=auth.uid())))));
drop policy if exists own on live_locations; create policy own on live_locations for all using (user_id=auth.uid()) with check (user_id=auth.uid() and (trip_id is null or in_trip(trip_id)));
drop policy if exists i on reports; create policy i on reports for insert with check (reporter=auth.uid());
drop policy if exists a on reports; create policy a on reports for all using (is_admin());
drop policy if exists i on tickets; create policy i on tickets for insert with check (user_id=auth.uid() and reply is null);
drop policy if exists r on tickets; create policy r on tickets for select using (user_id=auth.uid() or is_admin());
drop policy if exists a on tickets; create policy a on tickets for update using (is_admin());

do $$ begin alter table profiles add constraint username_format check (username ~ '^[a-z0-9_]{3,20}$'); exception when duplicate_object then null; end $$;
drop policy if exists r on follows; create policy r on follows for select to authenticated using (not blocked_with(follower) and not blocked_with(followed));
create or replace function on_block() returns trigger language plpgsql security definer set search_path=public as
$$ begin delete from follows where (follower=new.blocker and followed=new.blocked) or (follower=new.blocked and followed=new.blocker); return new; end $$;
create or replace trigger block_cleanup after insert on blocks for each row execute function on_block();
-- fix: "followers" broadcasts must be visible to the broadcaster's followers
drop policy if exists r on live_locations;
drop policy if exists r on live_locations; create policy r on live_locations for select to authenticated using (user_id=auth.uid() or (expires_at>now() and not blocked_with(user_id) and (
 audience='public' or (audience='trip' and in_trip(trip_id))
 or (audience='followers' and exists(select 1 from follows f where f.follower=auth.uid() and f.followed=live_locations.user_id)))));

alter table listings add column if not exists phone text not null default '';
drop policy if exists d on places; create policy d on places for delete using (owner=auth.uid() or is_admin());

alter table payments add column if not exists plan plan not null default 'gold';
alter table trips add column if not exists created_at timestamptz not null default now();
revoke update on trips from anon, authenticated;
grant update(title,starts_at,dest_lat,dest_lng) on trips to authenticated;

create or replace function plan_of(u uuid) returns plan language sql stable security definer set search_path=public as
$$ select coalesce((select plan from subscriptions where user_id=u and expires_at>now()),'free') $$;

create or replace function limit_trips() returns trigger language plpgsql security definer set search_path=public as
$$ begin new.created_at := now();
 if plan_of(new.owner)='free' and (select count(*) from trips where owner=new.owner and created_at>=date_trunc('month',now()))>=2
 then raise exception 'Free plan allows 2 trips a month. Upgrade to host more.'; end if; return new; end $$;
create or replace trigger trip_limit before insert on trips for each row execute function limit_trips();

create or replace function limit_listings() returns trigger language plpgsql security definer set search_path=public as
$$ declare max int := case plan_of(new.seller) when 'free' then 3 when 'gold' then 15 end;
begin
 if not new.sold and (tg_op='INSERT' or old.sold) and max is not null
  and (select count(*) from listings where seller=new.seller and not sold)>=max
 then raise exception 'Your plan allows % active listings.', max; end if; return new; end $$;
create or replace trigger listing_limit before insert or update of sold on listings for each row execute function limit_listings();

-- one transaction, safe to call twice
create or replace function apply_payment(ref text, ok boolean) returns void language plpgsql security definer set search_path=public as
$$ declare p payments;
begin
 update payments set status=case when ok then 'paid' else 'failed' end
  where provider='mpesa' and provider_ref=ref and status='pending' returning * into p;
 if p.id is null or not ok then return; end if;
 update subscriptions set provider='mpesa', plan=p.plan,
  expires_at=case when plan=p.plan and expires_at>now() then expires_at else now() end + interval '30 days'
  where user_id=p.user_id;
end $$;
revoke execute on function apply_payment(text,boolean) from public, anon, authenticated;
grant execute on function apply_payment(text,boolean) to service_role;

create or replace function new_user() returns trigger language plpgsql security definer set search_path=public as
$$ declare u text := lower(new.raw_user_meta_data->>'username');
begin
 if u !~ '^[a-z0-9_]{3,20}$' or exists(select 1 from profiles where username=u) then u := null; end if;
 insert into profiles(id,username) values(new.id,u);
 insert into subscriptions(user_id) values(new.id);
 return new;
end $$;
create or replace function username_free(u text) returns boolean language sql stable security definer set search_path=public as
$$ select not exists(select 1 from profiles where username=lower(u)) $$;
grant execute on function username_free(text) to anon, authenticated;

alter table bikes add column if not exists plate text;
create table if not exists notifications(id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade,
 actor uuid not null references profiles on delete cascade, kind text not null, post_id uuid references posts on delete cascade,
 read boolean not null default false, created_at timestamptz not null default now());
create unique index if not exists notifications_once on notifications(user_id,actor,kind,coalesce(post_id,actor));
alter table notifications enable row level security;
drop policy if exists r on notifications; create policy r on notifications for select using (user_id=auth.uid());
drop policy if exists u on notifications; create policy u on notifications for update using (user_id=auth.uid());
create or replace function notify_rider() returns trigger language plpgsql security definer set search_path=public as
$$ declare who uuid; me uuid := auth.uid(); p uuid;
begin
 if tg_table_name in ('likes','comments') then p := new.post_id; select author into who from posts where id=p;
 elsif tg_table_name='follows' then who := new.followed;
 else who := new.user_id; end if;
 if who is not null and me is not null and who<>me then
  insert into notifications(user_id,actor,kind,post_id) values(who,me,tg_table_name,p) on conflict do nothing; end if;
 return new;
end $$;
create or replace trigger n after insert on likes for each row execute function notify_rider();
create or replace trigger n after insert on comments for each row execute function notify_rider();
create or replace trigger n after insert on follows for each row execute function notify_rider();
create or replace trigger n after insert on trip_members for each row execute function notify_rider();

-- table permissions (row level security still decides which rows)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on subscriptions, payments from authenticated;
revoke update on profiles, trips, trip_members, notifications from authenticated;
grant update(username,bio,avatar_url) on profiles to authenticated;
grant update(title,starts_at,dest_lat,dest_lng) on trips to authenticated;
grant update(accepted) on trip_members to authenticated;
grant update(read) on notifications to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('media','media',true,5242880,array['image/jpeg','image/png','image/webp']) on conflict do nothing;
drop policy if exists media_add on storage.objects; create policy media_add on storage.objects for insert to authenticated
 with check (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);

create table if not exists emergency_contacts(id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references profiles on delete cascade, name text not null, phone text not null);
alter table emergency_contacts enable row level security;
drop policy if exists own on emergency_contacts; create policy own on emergency_contacts for all using (user_id=auth.uid()) with check (user_id=auth.uid());
grant select, insert, delete on emergency_contacts to authenticated;

create table if not exists clubs(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles on delete cascade,
 name text not null unique check(char_length(name) between 3 and 50), about text);
create table if not exists club_members(club_id uuid references clubs on delete cascade, user_id uuid default auth.uid() references profiles on delete cascade, primary key(club_id,user_id));
create table if not exists topics(id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references profiles on delete cascade,
 club_id uuid references clubs on delete cascade, category text not null, title text not null check(char_length(title)<=150),
 body text not null check(char_length(body)<=3000), created_at timestamptz default now());
create table if not exists replies(id uuid primary key default gen_random_uuid(), topic_id uuid not null references topics on delete cascade,
 author uuid not null default auth.uid() references profiles on delete cascade, body text not null check(char_length(body)<=2000), created_at timestamptz default now());
create table if not exists reviews(id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references profiles on delete cascade,
 make text not null, model text not null, rating int not null check(rating between 1 and 5), body text not null, unique(author,make,model));
create or replace function is_member(c uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from club_members where club_id=c and user_id=auth.uid()) $$;
create or replace function join_own_club() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into club_members(club_id,user_id) values(new.id,new.owner); return new; end $$;
create or replace trigger own_member after insert on clubs for each row execute function join_own_club();
do $$ declare t text; begin foreach t in array array['clubs','club_members','topics','replies','reviews']
 loop execute format('alter table %I enable row level security',t);
 execute format('grant select,insert,delete on %I to authenticated',t); end loop; end $$;
drop policy if exists r on clubs; create policy r on clubs for select to authenticated using (true);
drop policy if exists i on clubs; create policy i on clubs for insert with check (owner=auth.uid());
drop policy if exists d on clubs; create policy d on clubs for delete using (owner=auth.uid() or is_admin());
drop policy if exists r on club_members; create policy r on club_members for select to authenticated using (true);
drop policy if exists i on club_members; create policy i on club_members for insert with check (user_id=auth.uid());
drop policy if exists d on club_members; create policy d on club_members for delete using (user_id=auth.uid());
drop policy if exists r on topics; create policy r on topics for select to authenticated using (not blocked_with(author) and (club_id is null or is_member(club_id) or is_admin()));
drop policy if exists i on topics; create policy i on topics for insert with check (author=auth.uid() and (club_id is null or is_member(club_id)));
drop policy if exists d on topics; create policy d on topics for delete using (author=auth.uid() or is_admin());
drop policy if exists r on replies; create policy r on replies for select to authenticated using (not blocked_with(author) and exists(select 1 from topics t where t.id=topic_id));
drop policy if exists i on replies; create policy i on replies for insert with check (author=auth.uid() and exists(select 1 from topics t where t.id=topic_id));
drop policy if exists d on replies; create policy d on replies for delete using (author=auth.uid() or is_admin());
drop policy if exists r on reviews; create policy r on reviews for select to authenticated using (not blocked_with(author));
drop policy if exists i on reviews; create policy i on reviews for insert with check (author=auth.uid());
drop policy if exists d on reviews; create policy d on reviews for delete using (author=auth.uid() or is_admin());

create table if not exists rides(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references profiles on delete cascade,
 km numeric(8,2) not null, seconds int not null, max_kmh int not null, route jsonb not null default '[]', created_at timestamptz not null default now());
create table if not exists messages(id uuid primary key default gen_random_uuid(), sender uuid not null default auth.uid() references profiles on delete cascade,
 recipient uuid not null references profiles on delete cascade, body text not null check(char_length(body) between 1 and 2000), created_at timestamptz not null default now());
alter table rides enable row level security;
alter table messages enable row level security;
drop policy if exists own on rides; create policy own on rides for all using (user_id=auth.uid()) with check (user_id=auth.uid());
drop policy if exists r on messages; create policy r on messages for select using (auth.uid() in (sender,recipient) and not blocked_with(case when sender=auth.uid() then recipient else sender end));
-- you can message someone who follows you, or who has written to you
create or replace function can_message(other uuid) returns boolean language sql stable security definer set search_path=public as
$$ select not blocked_with(other) and (exists(select 1 from follows where follower=other and followed=auth.uid())
 or exists(select 1 from messages where sender=other and recipient=auth.uid())) $$;
drop policy if exists i on messages; create policy i on messages for insert with check (sender=auth.uid() and can_message(recipient));
grant select, insert, delete on rides to authenticated;
grant select, insert on messages to authenticated;

-- accounts created before the tables existed
insert into profiles(id) select id from auth.users on conflict do nothing;
insert into subscriptions(user_id) select id from profiles on conflict do nothing;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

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
select 'I RIDE database ready' as result;

alter table profiles add column if not exists full_name text;
alter table profiles add column if not exists town text;
alter table profiles add column if not exists style text;
alter table profiles add column if not exists years int check(years between 0 and 70);
alter table bikes add column if not exists photos text[] not null default '{}';
grant update(username,bio,avatar_url,full_name,town,style,years) on profiles to authenticated;
grant update on bikes to authenticated;
update storage.buckets set allowed_mime_types=array['image/jpeg','image/png','image/webp'], file_size_limit=5242880 where id='media';
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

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

alter table profiles add column if not exists account_type text not null default 'rider' check(account_type in('rider','business'));
alter table places add column if not exists about text;
alter table places add column if not exists hours text;
alter table places add column if not exists photos text[] not null default '{}';
create table if not exists products(id uuid primary key default gen_random_uuid(), place_id uuid not null references places on delete cascade,
 name text not null, price numeric(12,2) not null check(price>=0), photo text);
create or replace function new_user() returns trigger language plpgsql security definer set search_path=public as
$$ declare u text := lower(new.raw_user_meta_data->>'username');
begin
 if u !~ '^[a-z0-9_]{3,20}$' or exists(select 1 from profiles where username=u) then u := null; end if;
 insert into profiles(id,username,account_type) values(new.id,u,case when new.raw_user_meta_data->>'account_type'='business' then 'business' else 'rider' end);
 insert into subscriptions(user_id) values(new.id);
 return new;
end $$;
-- only an admin can approve; renaming sends a business back for review
create or replace function guard_place() returns trigger language plpgsql security definer set search_path=public as
$$ begin if auth.uid() is not null and not is_admin() then
  if new.verified and not old.verified then raise exception 'Only an admin can approve a business.'; end if;
  if new.name<>old.name then new.verified := false; end if; end if; return new; end $$;
create or replace trigger place_guard before update on places for each row execute function guard_place();
drop policy if exists own on places; create policy own on places for update using (owner=auth.uid()) with check (owner=auth.uid());
drop policy if exists ai on places; create policy ai on places for insert with check (owner=auth.uid() and is_admin());
revoke update on places from authenticated; grant update(name,phone,about,hours,photos,verified) on places to authenticated;
alter table products enable row level security;
drop policy if exists r on products; create policy r on products for select to authenticated using (exists(select 1 from places p where p.id=place_id));
drop policy if exists own on products; create policy own on products for all using (exists(select 1 from places p where p.id=place_id and p.owner=auth.uid()))
 with check (exists(select 1 from places p where p.id=place_id and p.owner=auth.uid()));
grant select,insert,delete on products to authenticated;
grant all on products to service_role;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

alter table trips add column if not exists kind text, add column if not exists meet text, add column if not exists meet_lat double precision,
 add column if not exists meet_lng double precision, add column if not exists notes text, add column if not exists max_riders int check(max_riders between 2 and 500), add column if not exists pace text;
alter table listings add column if not exists make text, add column if not exists model text, add column if not exists condition text, add column if not exists description text;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

alter table profiles add column if not exists is_private boolean not null default false;
alter table follows add column if not exists accepted boolean not null default true;
grant update(is_private) on profiles to authenticated;
create or replace function follow_guard() returns trigger language plpgsql security definer set search_path=public as
$$ begin
 if tg_op='INSERT' then new.accepted := not coalesce((select is_private from profiles where id=new.followed),false);
 elsif new.follower<>old.follower or new.followed<>old.followed or (auth.uid()<>old.followed) then raise exception 'Only the account owner can approve a follower.'; end if;
 return new; end $$;
create or replace trigger guard before insert or update on follows for each row execute function follow_guard();
drop policy if exists approve on follows; create policy approve on follows for update using (followed=auth.uid());
drop policy if exists remove on follows; create policy remove on follows for delete using (followed=auth.uid());
create or replace function can_see(u uuid) returns boolean language sql stable security definer set search_path=public as
$$ select u=auth.uid() or is_admin() or not coalesce((select is_private from profiles where id=u),false)
 or exists(select 1 from follows where followed=u and follower=auth.uid() and accepted) $$;
drop policy if exists private on posts; create policy private on posts as restrictive for select using (can_see(author));
drop policy if exists private on stories; create policy private on stories as restrictive for select using (can_see(user_id));
drop policy if exists private on live_locations; create policy private on live_locations as restrictive for select
 using (audience<>'followers' or user_id=auth.uid() or exists(select 1 from follows where followed=user_id and follower=auth.uid() and accepted));
create or replace function can_message(other uuid) returns boolean language sql stable security definer set search_path=public as
$$ select not blocked_with(other) and (exists(select 1 from follows where follower=other and followed=auth.uid() and accepted)
 or exists(select 1 from messages where sender=other and recipient=auth.uid())) $$;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

alter table clubs add column if not exists cover text;
alter table topics add column if not exists media text;
drop policy if exists edit on clubs; create policy edit on clubs for update using (owner=auth.uid()) with check (owner=auth.uid());
grant update(about,cover) on clubs to authenticated;
create table if not exists post_views(post_id uuid references posts on delete cascade, user_id uuid default auth.uid() references profiles on delete cascade);
alter table post_views enable row level security;
drop policy if exists r on post_views; create policy r on post_views for select to authenticated using (exists(select 1 from posts p where p.id=post_id));
drop policy if exists i on post_views; create policy i on post_views for insert with check (user_id=auth.uid() and exists(select 1 from posts p where p.id=post_id));
grant select,insert on post_views to authenticated;
grant all on post_views to service_role;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

-- stories are only for the author and approved followers
drop policy if exists followers_only on stories; create policy followers_only on stories as restrictive for select
 using (user_id=auth.uid() or is_admin() or exists(select 1 from follows f where f.followed=user_id and f.follower=auth.uid() and f.accepted));
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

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

alter table likes add column if not exists emoji text not null default '❤️' check(char_length(emoji)<=8);
alter table stories add column if not exists caption text check(char_length(caption)<=200);
revoke update on likes, posts from authenticated; grant update(emoji) on likes to authenticated; grant update(body) on posts to authenticated;
drop policy if exists u on likes; create policy u on likes for update using (user_id=auth.uid());
drop policy if exists edit_own on posts; create policy edit_own on posts for update using (author=auth.uid()) with check (author=auth.uid());
drop policy if exists admin_remove on trips; create policy admin_remove on trips for delete using (is_admin());
-- followers may reply to a current story
create or replace function can_message(other uuid) returns boolean language sql stable security definer set search_path=public as
$$ select not blocked_with(other) and (exists(select 1 from follows where follower=other and followed=auth.uid() and accepted)
 or exists(select 1 from messages where sender=other and recipient=auth.uid())
 or (exists(select 1 from follows where follower=auth.uid() and followed=other and accepted) and exists(select 1 from stories where user_id=other and created_at>now()-interval '24 hours'))) $$;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

alter table trainers add column if not exists about text, add column if not exists photo text, add column if not exists classes text, add column if not exists languages text;
alter table lesson_requests add column if not exists lesson_at timestamptz, add column if not exists paid boolean not null default false;
alter table payments add column if not exists lesson_id uuid references lesson_requests on delete set null;
drop policy if exists unpaid on lesson_requests; create policy unpaid on lesson_requests as restrictive for insert with check (not paid);
create or replace function apply_payment(ref text, ok boolean) returns void language plpgsql security definer set search_path=public as
$$ declare p payments;
begin
 update payments set status=case when ok then 'paid' else 'failed' end where provider='mpesa' and provider_ref=ref and status='pending' returning * into p;
 if p.id is null or not ok then return; end if;
 if p.lesson_id is not null then update lesson_requests set paid=true where id=p.lesson_id; return; end if;
 update subscriptions set provider='mpesa', plan=p.plan,
  expires_at=case when plan=p.plan and expires_at>now() then expires_at else now() end + interval '30 days' where user_id=p.user_id;
end $$;
create table if not exists trainer_reviews(trainer uuid references trainers on delete cascade, learner uuid default auth.uid() references profiles on delete cascade,
 stars int not null check(stars between 1 and 5), primary key(trainer,learner));
alter table trainer_reviews enable row level security;
drop policy if exists r on trainer_reviews; create policy r on trainer_reviews for select to authenticated using (true);
drop policy if exists i on trainer_reviews; create policy i on trainer_reviews for insert with check (learner=auth.uid() and
 exists(select 1 from lesson_requests l where l.trainer=trainer_reviews.trainer and l.learner=auth.uid() and l.status='accepted' and l.lesson_at<now()));
grant select,insert on trainer_reviews to authenticated; grant all on trainer_reviews to service_role;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

alter table listings add column if not exists delivery boolean not null default false, add column if not exists town text;
alter table reviews add column if not exists photo text;
create table if not exists orders(id uuid primary key default gen_random_uuid(), listing_id uuid not null references listings on delete cascade,
 buyer uuid not null default auth.uid() references profiles on delete cascade, method text not null check(method in('Pickup','Delivery')), address text, phone text not null,
 status text not null default 'new' check(status in('new','accepted','sent','completed','cancelled')), created_at timestamptz default now());
create table if not exists banners(id uuid primary key default gen_random_uuid(), image text not null, title text not null, link text check(link is null or link like 'https://%'), created_at timestamptz default now());
alter table orders enable row level security; alter table banners enable row level security;
create or replace function sells(l uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from listings where id=l and seller=auth.uid()) $$;
drop policy if exists r on orders; create policy r on orders for select using (buyer=auth.uid() or sells(listing_id));
drop policy if exists i on orders; create policy i on orders for insert with check (buyer=auth.uid() and status='new' and exists(select 1 from listings l where l.id=listing_id and not l.sold and l.seller<>auth.uid()));
drop policy if exists u on orders; create policy u on orders for update using (buyer=auth.uid() or sells(listing_id)) with check (sells(listing_id) or status in('cancelled','completed'));
drop policy if exists r on banners; create policy r on banners for select to authenticated using (true);
drop policy if exists a on banners; create policy a on banners for all using (is_admin()) with check (is_admin());
grant select,insert on orders to authenticated; revoke update on orders from authenticated; grant update(status) on orders to authenticated;
grant select,insert,delete on banners to authenticated; grant all on orders, banners to service_role;
create or replace function notify_order() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into notifications(user_id,actor,kind) select seller,new.buyer,'orders' from listings where id=new.listing_id
 on conflict (user_id,actor,kind,(coalesce(post_id,actor))) do update set read=false, created_at=now(); return new; end $$;
create or replace trigger alert after insert on orders for each row execute function notify_order();
create or replace function admin_stats() returns json language sql stable security definer set search_path=public as
$$ select case when is_admin() then json_build_object('Riders',(select count(*) from profiles),'Posts',(select count(*) from posts),'Trips',(select count(*) from trips),
 'Listings',(select count(*) from listings),'Orders',(select count(*) from orders),'Open reports',(select count(*) from reports where status='open'),
 'Paid KES',(select coalesce(sum(amount),0) from payments where status='paid')) end $$;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

create table if not exists shared_routes(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references profiles on delete cascade,
 title text not null check(char_length(title) between 3 and 80), km numeric(8,2) not null, line jsonb not null, created_at timestamptz default now());
alter table shared_routes enable row level security;
drop policy if exists r on shared_routes; create policy r on shared_routes for select to authenticated using (can_see(owner) and not blocked_with(owner));
drop policy if exists i on shared_routes; create policy i on shared_routes for insert with check (owner=auth.uid());
drop policy if exists d on shared_routes; create policy d on shared_routes for delete using (owner=auth.uid() or is_admin());
grant select,insert,delete on shared_routes to authenticated; grant all on shared_routes to service_role;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

alter table profiles add column if not exists skills text[] not null default '{}';
grant update(skills) on profiles to authenticated;
create table if not exists rider_ratings(rider uuid references profiles on delete cascade, rater uuid default auth.uid() references profiles on delete cascade,
 stars int not null check(stars between 1 and 5), primary key(rider,rater), check(rider<>rater));
create or replace function rode_with(u uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from trips t where t.starts_at<now()
 and (t.owner=u or exists(select 1 from trip_members m where m.trip_id=t.id and m.user_id=u and m.accepted))
 and (t.owner=auth.uid() or exists(select 1 from trip_members m where m.trip_id=t.id and m.user_id=auth.uid() and m.accepted))) $$;
alter table rider_ratings enable row level security;
drop policy if exists own on rider_ratings; create policy own on rider_ratings for all using (rater=auth.uid()) with check (rater=auth.uid() and rode_with(rider) and not blocked_with(rider));
grant select,insert,update,delete on rider_ratings to authenticated; grant all on rider_ratings to service_role;
-- totals only; individual rides and who rated stay private
create or replace function rider_card(u uuid) returns json language sql stable security definer set search_path=public as
$$ select json_build_object('rating',(select round(avg(stars),1) from rider_ratings where rider=u),'ratings',(select count(*) from rider_ratings where rider=u),
 'likes',(select count(*) from likes l join posts p on p.id=l.post_id where p.author=u),
 'km',case when can_see(u) then (select coalesce(round(sum(km)),0) from rides where user_id=u) end,
 'followers',(select count(*) from follows where followed=u and accepted),'following',(select count(*) from follows where follower=u and accepted),
 'can_rate',rode_with(u)) $$;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

-- connected riders chat freely; anyone else may send one hello until it is answered
create or replace function can_message(other uuid) returns boolean language sql stable security definer set search_path=public as
$$ select other<>auth.uid() and not blocked_with(other) and (
 exists(select 1 from follows where accepted and ((follower=other and followed=auth.uid())))
 or exists(select 1 from messages where sender=other and recipient=auth.uid())
 or not exists(select 1 from messages where sender=auth.uid() and recipient=other)) $$;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;
update storage.buckets set file_size_limit=52428800 where id='media';
select 'I RIDE database ready' as result;

alter table profiles add column if not exists interests text[] not null default '{}';
grant update(interests) on profiles to authenticated;
alter table clubs add column if not exists town text, add column if not exists category text, add column if not exists schedule text, add column if not exists rules text;
alter table messages add column if not exists read_at timestamptz;
drop policy if exists mark_read on messages; create policy mark_read on messages for update using (recipient=auth.uid()) with check (recipient=auth.uid());
revoke update on messages from authenticated; grant update(read_at) on messages to authenticated;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

create or replace function limit_clubs() returns trigger language plpgsql security definer set search_path=public as
$$ declare max int := case plan_of(new.owner) when 'free' then 1 when 'gold' then 3 end;
begin if max is not null and not is_admin() and (select count(*) from clubs where owner=new.owner)>=max
 then raise exception 'Your plan allows % club(s). See Plans to add more.', max; end if; return new; end $$;
create or replace trigger club_limit before insert on clubs for each row execute function limit_clubs();
create or replace function paid_trainer() returns trigger language plpgsql security definer set search_path=public as
$$ begin if plan_of(new.user_id)='free' and not is_admin() then raise exception 'Teaching needs the Gold or Platinum plan.'; end if; return new; end $$;
create or replace trigger trainer_plan before insert on trainers for each row execute function paid_trainer();
create or replace function notify_ticket() returns trigger language plpgsql security definer set search_path=public as
$$ begin if new.reply is distinct from old.reply and auth.uid() is not null and auth.uid()<>new.user_id then
 insert into notifications(user_id,actor,kind) values(new.user_id,auth.uid(),'tickets')
 on conflict (user_id,actor,kind,(coalesce(post_id,actor))) do update set read=false, created_at=now(); end if; return new; end $$;
create or replace trigger replied after update on tickets for each row execute function notify_ticket();
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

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

alter table post_views drop constraint if exists post_views_pkey;
alter table trips add column if not exists route jsonb;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

alter table post_views add column if not exists created_at timestamptz not null default now();
-- riders can count views but cannot read who viewed
revoke select on post_views from authenticated; grant select(post_id, created_at) on post_views to authenticated;
create or replace function post_stats(p uuid) returns json language sql stable security definer set search_path=public as
$$ select case when exists(select 1 from posts where id=p and (author=auth.uid() or is_admin())) then json_build_object(
 'views',(select count(*) from post_views where post_id=p),'viewers',(select count(distinct user_id) from post_views where post_id=p),
 'likes',(select count(*) from likes where post_id=p),'comments',(select count(*) from comments where post_id=p),
 'days',(select json_agg((select count(*) from post_views where post_id=p and created_at::date=d::date) order by d) from generate_series(current_date-6,current_date,interval '1 day') d)) end $$;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

alter table listings add column if not exists lat double precision, add column if not exists lng double precision;
alter table orders add column if not exists meet_lat double precision, add column if not exists meet_lng double precision, add column if not exists meet_time text;
-- a seller's position is stored only roughly (about 1 km), never their exact spot
create or replace function blur_listing() returns trigger language plpgsql as
$$ begin new.lat := round(new.lat::numeric,2); new.lng := round(new.lng::numeric,2); return new; end $$;
create or replace trigger blur before insert or update of lat,lng on listings for each row execute function blur_listing();
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

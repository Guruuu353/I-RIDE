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

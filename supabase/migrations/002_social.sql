alter table profiles add constraint username_format check (username ~ '^[a-z0-9_]{3,20}$');
create policy r on follows for select to authenticated using (not blocked_with(follower) and not blocked_with(followed));
create function on_block() returns trigger language plpgsql security definer set search_path=public as
$$ begin delete from follows where (follower=new.blocker and followed=new.blocked) or (follower=new.blocked and followed=new.blocker); return new; end $$;
create trigger block_cleanup after insert on blocks for each row execute function on_block();
-- fix: "followers" broadcasts must be visible to the broadcaster's followers
drop policy r on live_locations;
create policy r on live_locations for select to authenticated using (user_id=auth.uid() or (expires_at>now() and not blocked_with(user_id) and (
 audience='public' or (audience='trip' and in_trip(trip_id))
 or (audience='followers' and exists(select 1 from follows f where f.follower=auth.uid() and f.followed=live_locations.user_id)))));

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

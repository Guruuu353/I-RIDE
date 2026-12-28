create or replace function new_user() returns trigger language plpgsql security definer set search_path=public as
$$ declare u text := lower(new.raw_user_meta_data->>'username');
begin
 if u !~ '^[a-z0-9_]{3,20}$' or exists(select 1 from profiles where username=u) then u := null; end if;
 insert into profiles(id,username) values(new.id,u);
 insert into subscriptions(user_id) values(new.id);
 return new;
end $$;
create function username_free(u text) returns boolean language sql stable security definer set search_path=public as
$$ select not exists(select 1 from profiles where username=lower(u)) $$;
grant execute on function username_free(text) to anon, authenticated;

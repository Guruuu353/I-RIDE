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

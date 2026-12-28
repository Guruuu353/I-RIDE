alter table bikes add column if not exists plate text;
create table notifications(id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade,
 actor uuid not null references profiles on delete cascade, kind text not null, post_id uuid references posts on delete cascade,
 read boolean not null default false, created_at timestamptz not null default now());
create unique index on notifications(user_id,actor,kind,coalesce(post_id,actor));
alter table notifications enable row level security;
create policy r on notifications for select using (user_id=auth.uid());
create policy u on notifications for update using (user_id=auth.uid());
create function notify_rider() returns trigger language plpgsql security definer set search_path=public as
$$ declare who uuid; me uuid := auth.uid(); p uuid;
begin
 if tg_table_name in ('likes','comments') then p := new.post_id; select author into who from posts where id=p;
 elsif tg_table_name='follows' then who := new.followed;
 else who := new.user_id; end if;
 if who is not null and me is not null and who<>me then
  insert into notifications(user_id,actor,kind,post_id) values(who,me,tg_table_name,p) on conflict do nothing; end if;
 return new;
end $$;
create trigger n after insert on likes for each row execute function notify_rider();
create trigger n after insert on comments for each row execute function notify_rider();
create trigger n after insert on follows for each row execute function notify_rider();
create trigger n after insert on trip_members for each row execute function notify_rider();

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
create policy media_add on storage.objects for insert to authenticated
 with check (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);

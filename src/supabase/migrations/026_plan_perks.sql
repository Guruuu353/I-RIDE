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

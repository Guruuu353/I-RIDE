alter table payments add column plan plan not null default 'gold';
alter table trips add column created_at timestamptz not null default now();
revoke update on trips from anon, authenticated;
grant update(title,starts_at,dest_lat,dest_lng) on trips to authenticated;

create function plan_of(u uuid) returns plan language sql stable security definer set search_path=public as
$$ select coalesce((select plan from subscriptions where user_id=u and expires_at>now()),'free') $$;

create function limit_trips() returns trigger language plpgsql security definer set search_path=public as
$$ begin new.created_at := now();
 if plan_of(new.owner)='free' and (select count(*) from trips where owner=new.owner and created_at>=date_trunc('month',now()))>=2
 then raise exception 'Free plan allows 2 trips a month. Upgrade to host more.'; end if; return new; end $$;
create trigger trip_limit before insert on trips for each row execute function limit_trips();

create function limit_listings() returns trigger language plpgsql security definer set search_path=public as
$$ declare max int := case plan_of(new.seller) when 'free' then 3 when 'gold' then 15 end;
begin
 if not new.sold and (tg_op='INSERT' or old.sold) and max is not null
  and (select count(*) from listings where seller=new.seller and not sold)>=max
 then raise exception 'Your plan allows % active listings.', max; end if; return new; end $$;
create trigger listing_limit before insert or update of sold on listings for each row execute function limit_listings();

-- one transaction, safe to call twice
create function apply_payment(ref text, ok boolean) returns void language plpgsql security definer set search_path=public as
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

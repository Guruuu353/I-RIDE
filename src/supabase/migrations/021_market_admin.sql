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

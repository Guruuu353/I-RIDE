alter table listings add column if not exists lat double precision, add column if not exists lng double precision;
alter table orders add column if not exists meet_lat double precision, add column if not exists meet_lng double precision, add column if not exists meet_time text;
-- a seller's position is stored only roughly (about 1 km), never their exact spot
create or replace function blur_listing() returns trigger language plpgsql as
$$ begin new.lat := round(new.lat::numeric,2); new.lng := round(new.lng::numeric,2); return new; end $$;
create or replace trigger blur before insert or update of lat,lng on listings for each row execute function blur_listing();
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

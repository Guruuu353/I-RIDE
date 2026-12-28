alter table trips add column if not exists kind text, add column if not exists meet text, add column if not exists meet_lat double precision,
 add column if not exists meet_lng double precision, add column if not exists notes text, add column if not exists max_riders int check(max_riders between 2 and 500), add column if not exists pace text;
alter table listings add column if not exists make text, add column if not exists model text, add column if not exists condition text, add column if not exists description text;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

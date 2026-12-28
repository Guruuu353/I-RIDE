alter table post_views drop constraint if exists post_views_pkey;
alter table trips add column if not exists route jsonb;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

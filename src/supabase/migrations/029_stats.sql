alter table post_views add column if not exists created_at timestamptz not null default now();
-- riders can count views but cannot read who viewed
revoke select on post_views from authenticated; grant select(post_id, created_at) on post_views to authenticated;
create or replace function post_stats(p uuid) returns json language sql stable security definer set search_path=public as
$$ select case when exists(select 1 from posts where id=p and (author=auth.uid() or is_admin())) then json_build_object(
 'views',(select count(*) from post_views where post_id=p),'viewers',(select count(distinct user_id) from post_views where post_id=p),
 'likes',(select count(*) from likes where post_id=p),'comments',(select count(*) from comments where post_id=p),
 'days',(select json_agg((select count(*) from post_views where post_id=p and created_at::date=d::date) order by d) from generate_series(current_date-6,current_date,interval '1 day') d)) end $$;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

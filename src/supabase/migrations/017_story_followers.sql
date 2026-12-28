-- stories are only for the author and approved followers
drop policy if exists followers_only on stories; create policy followers_only on stories as restrictive for select
 using (user_id=auth.uid() or is_admin() or exists(select 1 from follows f where f.followed=user_id and f.follower=auth.uid() and f.accepted));
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

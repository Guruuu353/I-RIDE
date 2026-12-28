-- connected riders chat freely; anyone else may send one hello until it is answered
create or replace function can_message(other uuid) returns boolean language sql stable security definer set search_path=public as
$$ select other<>auth.uid() and not blocked_with(other) and (
 exists(select 1 from follows where accepted and ((follower=other and followed=auth.uid())))
 or exists(select 1 from messages where sender=other and recipient=auth.uid())
 or not exists(select 1 from messages where sender=auth.uid() and recipient=other)) $$;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;
update storage.buckets set file_size_limit=52428800 where id='media';

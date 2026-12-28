alter table trainers add column if not exists about text, add column if not exists photo text, add column if not exists classes text, add column if not exists languages text;
alter table lesson_requests add column if not exists lesson_at timestamptz, add column if not exists paid boolean not null default false;
alter table payments add column if not exists lesson_id uuid references lesson_requests on delete set null;
drop policy if exists unpaid on lesson_requests; create policy unpaid on lesson_requests as restrictive for insert with check (not paid);
create or replace function apply_payment(ref text, ok boolean) returns void language plpgsql security definer set search_path=public as
$$ declare p payments;
begin
 update payments set status=case when ok then 'paid' else 'failed' end where provider='mpesa' and provider_ref=ref and status='pending' returning * into p;
 if p.id is null or not ok then return; end if;
 if p.lesson_id is not null then update lesson_requests set paid=true where id=p.lesson_id; return; end if;
 update subscriptions set provider='mpesa', plan=p.plan,
  expires_at=case when plan=p.plan and expires_at>now() then expires_at else now() end + interval '30 days' where user_id=p.user_id;
end $$;
create table if not exists trainer_reviews(trainer uuid references trainers on delete cascade, learner uuid default auth.uid() references profiles on delete cascade,
 stars int not null check(stars between 1 and 5), primary key(trainer,learner));
alter table trainer_reviews enable row level security;
drop policy if exists r on trainer_reviews; create policy r on trainer_reviews for select to authenticated using (true);
drop policy if exists i on trainer_reviews; create policy i on trainer_reviews for insert with check (learner=auth.uid() and
 exists(select 1 from lesson_requests l where l.trainer=trainer_reviews.trainer and l.learner=auth.uid() and l.status='accepted' and l.lesson_at<now()));
grant select,insert on trainer_reviews to authenticated; grant all on trainer_reviews to service_role;
notify pgrst, 'reload schema';
select 'I RIDE database ready' as result;

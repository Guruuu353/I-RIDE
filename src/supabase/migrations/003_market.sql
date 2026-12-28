alter table listings add column phone text not null default '';
create policy d on places for delete using (owner=auth.uid() or is_admin());

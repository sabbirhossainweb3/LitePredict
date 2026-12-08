alter table public.profiles add column if not exists is_admin boolean not null default false;
grant insert, update on public.markets to authenticated;
create policy "Admins can create markets" on public.markets
  for insert to authenticated
  with check (exists (select 1 from public.profiles where profiles.id = (select auth.uid()) and profiles.is_admin = true));
create policy "Admins can update markets" on public.markets
  for update to authenticated
  using (exists (select 1 from public.profiles where profiles.id = (select auth.uid()) and profiles.is_admin = true))
  with check (exists (select 1 from public.profiles where profiles.id = (select auth.uid()) and profiles.is_admin = true));

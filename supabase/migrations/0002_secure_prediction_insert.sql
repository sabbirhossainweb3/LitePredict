-- Move points accounting into an insert trigger.
-- This avoids exposing a SECURITY DEFINER RPC to authenticated clients.
drop function if exists public.place_prediction(uuid, integer, integer);

revoke all on public.predictions from anon;
grant insert on public.predictions to authenticated;

create policy "Users can place their own predictions" on public.predictions
  for insert to authenticated with check ((select auth.uid()) = user_id);

create or replace function public.debit_points_for_prediction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_market public.markets%rowtype;
begin
  if auth.uid() is null or auth.uid() <> new.user_id then
    raise exception 'You can only place predictions for your own account.';
  end if;

  if new.stake_points < 10 or new.stake_points > 500 then
    raise exception 'Stake must be between 10 and 500 practice points.';
  end if;

  select * into v_market
  from public.markets
  where id = new.market_id and status = 'open' and closes_at > now()
  for update;

  if not found then raise exception 'This market is closed.'; end if;
  if new.option_index < 0 or new.option_index >= jsonb_array_length(v_market.outcomes) then
    raise exception 'Choose a valid outcome.';
  end if;

  update public.profiles
  set points = points - new.stake_points
  where id = new.user_id and points >= new.stake_points;

  if not found then raise exception 'Not enough practice points.'; end if;
  return new;
end;
$$;

revoke all on function public.debit_points_for_prediction() from public, anon, authenticated;
drop trigger if exists debit_points_before_prediction on public.predictions;
create trigger debit_points_before_prediction
before insert on public.predictions
for each row execute procedure public.debit_points_for_prediction();

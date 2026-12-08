-- LitePredict: free-to-play community prediction app.
-- Points are non-transferable and have no monetary value.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  points integer not null default 1000 check (points >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.markets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  category text not null check (category in ('Football', 'Politics', 'Crypto')),
  outcomes jsonb not null check (jsonb_typeof(outcomes) = 'array' and jsonb_array_length(outcomes) between 2 and 6),
  status text not null default 'open' check (status in ('open', 'closed', 'resolved')),
  closes_at timestamptz not null,
  is_practice boolean not null default true check (is_practice = true),
  created_at timestamptz not null default now()
);

create table if not exists public.predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  market_id uuid not null references public.markets(id) on delete cascade,
  option_index integer not null check (option_index >= 0),
  stake_points integer not null check (stake_points between 10 and 500),
  created_at timestamptz not null default now(),
  unique (user_id, market_id)
);

alter table public.profiles enable row level security;
alter table public.markets enable row level security;
alter table public.predictions enable row level security;

grant select on public.markets to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (username) on public.profiles to authenticated;
grant select on public.predictions to authenticated;

create policy "Open markets are readable" on public.markets
  for select to anon, authenticated using (status = 'open');

create policy "Users can read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy "Users can update their own username" on public.profiles
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users can read their own predictions" on public.predictions
  for select to authenticated using ((select auth.uid()) = user_id);

-- Create a practice profile for each new auth user. This function is only
-- used by the auth trigger and is not exposed as an application RPC.
create or replace function public.handle_new_litepredict_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, points)
  values (new.id, null, 1000)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_litepredict_user() from public, anon, authenticated;

drop trigger if exists on_litepredict_user_created on auth.users;
create trigger on_litepredict_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_litepredict_user();

-- Atomic, authenticated-only prediction placement. No public/anonymous access.
create or replace function public.place_prediction(
  p_market_id uuid,
  p_option_index integer,
  p_stake_points integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_market public.markets%rowtype;
  v_points integer;
begin
  if v_user_id is null then
    raise exception 'Please sign in before predicting.';
  end if;

  if p_stake_points < 10 or p_stake_points > 500 then
    raise exception 'Stake must be between 10 and 500 practice points.';
  end if;

  select * into v_market
  from public.markets
  where id = p_market_id and status = 'open' and closes_at > now()
  for update;

  if not found then
    raise exception 'This market is closed.';
  end if;

  if p_option_index < 0 or p_option_index >= jsonb_array_length(v_market.outcomes) then
    raise exception 'Choose a valid outcome.';
  end if;

  update public.profiles
  set points = points - p_stake_points
  where id = v_user_id and points >= p_stake_points
  returning points into v_points;

  if not found then
    raise exception 'Not enough practice points.';
  end if;

  insert into public.predictions (user_id, market_id, option_index, stake_points)
  values (v_user_id, p_market_id, p_option_index, p_stake_points);

  return jsonb_build_object('success', true, 'remaining_points', v_points);
end;
$$;

revoke all on function public.place_prediction(uuid, integer, integer) from public, anon;
grant execute on function public.place_prediction(uuid, integer, integer) to authenticated;

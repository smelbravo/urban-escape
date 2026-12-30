create table if not exists public.urban_escape_runs (
  id bigint generated always as identity primary key,
  nickname text not null,
  cash integer not null check (cash between 0 and 1000000),
  chase_time integer not null check (chase_time between 0 and 86400),
  created_at timestamptz not null default now(),
  constraint urban_escape_runs_nickname_length
    check (char_length(btrim(nickname)) between 2 and 16)
);

create index if not exists urban_escape_runs_time_rank_idx
  on public.urban_escape_runs (chase_time desc, created_at asc);
create index if not exists urban_escape_runs_cash_rank_idx
  on public.urban_escape_runs (cash desc, created_at asc);

alter table public.urban_escape_runs enable row level security;

grant select on public.urban_escape_runs to anon, authenticated;
revoke insert, update, delete on public.urban_escape_runs from anon, authenticated;

drop policy if exists "Anyone can read the leaderboard" on public.urban_escape_runs;
create policy "Anyone can read the leaderboard"
  on public.urban_escape_runs for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can submit a valid run" on public.urban_escape_runs;

create or replace function public.submit_urban_escape_run(
  p_nickname text,
  p_cash integer,
  p_chase_time integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_nickname text;
  max_plausible_cash bigint;
begin
  clean_nickname := pg_catalog.btrim(p_nickname);
  if clean_nickname is null
    or pg_catalog.char_length(clean_nickname) < 2
    or pg_catalog.char_length(clean_nickname) > 16 then
    raise exception 'Nickname must contain 2 to 16 characters';
  end if;

  if p_cash is null or p_cash < 0 or p_cash > 1000000
    or p_chase_time is null or p_chase_time < 0 or p_chase_time > 86400 then
    raise exception 'Run score is outside the allowed range';
  end if;

  max_plausible_cash := 15000 * (pg_catalog.floor(p_chase_time / 3.0)::bigint + 1);
  if p_cash > max_plausible_cash then
    raise exception 'Cash is too high for the submitted escape time';
  end if;

  insert into public.urban_escape_runs (nickname, cash, chase_time)
  values (clean_nickname, p_cash, p_chase_time);
end;
$$;

revoke all on function public.submit_urban_escape_run(text, integer, integer) from public;
grant execute on function public.submit_urban_escape_run(text, integer, integer) to anon, authenticated;

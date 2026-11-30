-- Fixed-window rate limiting for Server Actions, and indexes for text search.

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1 check (hits > 0),
  primary key (key, window_start)
);
create index rate_limits_window_idx on public.rate_limits (window_start);

-- Server only: RLS on, no policies, no grants to anon or authenticated.
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

-- Counts this attempt and says whether it is still within the limit.
create function public.hit_rate_limit(bucket text, max_hits int, window_seconds int)
returns boolean
language plpgsql set search_path = '' as $$
declare
  started timestamptz := to_timestamp(floor(extract(epoch from now()) / window_seconds) * window_seconds);
  total int;
begin
  insert into public.rate_limits as r (key, window_start)
  values (bucket, started)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into total;

  return total <= max_hits;
end $$;

revoke execute on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;

select cron.schedule(
  'purge-rate-limits',
  '15 * * * *',
  $$ delete from public.rate_limits where window_start < now() - interval '1 day' $$
);

-- Activity and Jobs search company and role with ILIKE '%term%'.
create extension if not exists pg_trgm with schema extensions;
create index companies_name_trgm_idx on public.companies using gin (name extensions.gin_trgm_ops);
create index jobs_title_trgm_idx on public.jobs using gin (title extensions.gin_trgm_ops);

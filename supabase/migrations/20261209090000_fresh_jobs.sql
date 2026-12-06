-- Fresh jobs: a "listed" date for jobs with no posted date, and a throttled refresh
-- that a visit to the Jobs page can ask for.

-- When a job was listed: its posted date, else when Vouch first saw it. New column
-- goes last so the view can be replaced in place.
create or replace view public.job_feed with (security_invoker = true) as
select
  m.user_id,
  j.id as job_id,
  m.score,
  m.matched_skills,
  m.reasons,
  j.title,
  j.locations,
  array_to_string(j.locations, ', ') as location_text,
  j.remote,
  j.exp_min,
  j.exp_max,
  j.skills,
  j.url,
  j.posted_at,
  greatest(j.last_seen_at, j.verified_at) as verified_at,
  c.id as company_id,
  c.name as company_name,
  c.size as company_size,
  exists (
    select 1 from public.runs r
    where r.job_id = j.id and r.user_id = m.user_id and r.status <> 'failed'
  ) as already_run,
  public.is_company_blocked(m.user_id, c.id) as blocked,
  (
    j.source = 'instahyre' and j.fingerprint is not null and exists (
      select 1 from public.jobs a
      where a.fingerprint = j.fingerprint and a.source <> 'instahyre'
        and a.created_by is null and a.closed_at is null
        and public.job_is_fresh(a.source, a.last_seen_at, a.verified_at, a.is_demo)
    )
  ) as is_duplicate,
  coalesce(j.posted_at, j.ingested_at) as listed_at
from public.job_matches m
join public.jobs j on j.id = m.job_id
join public.companies c on c.id = j.company_id
where not public.job_is_closed(j.closed_at, j.expires_at)
  and public.job_is_fresh(j.source, j.last_seen_at, j.verified_at, j.is_demo or j.created_by is not null);

-- One row: when a refresh was last started. Nobody reads it but the function below.
create table public.job_refresh (
  id boolean primary key default true check (id),
  requested_at timestamptz not null
);
alter table public.job_refresh enable row level security;
revoke all on public.job_refresh from anon, authenticated;

-- Starts every provider's ingest, at most once in three hours however many people ask.
create function public.request_job_refresh()
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  started boolean;
  provider text;
begin
  if auth.uid() is null then
    return false;
  end if;
  insert into public.job_refresh as r (id, requested_at) values (true, now())
  on conflict (id) do update set requested_at = now()
    where r.requested_at < now() - interval '3 hours'
  returning true into started;
  if started is not true then
    return false;
  end if;
  foreach provider in array array['greenhouse', 'lever', 'ashby', 'recruitee', 'keka', 'zoho', 'freshteam', 'instahyre'] loop
    perform private.invoke_function('ingest', jsonb_build_object('provider', provider));
  end loop;
  return true;
end $$;
revoke execute on function public.request_job_refresh() from public, anon;
grant execute on function public.request_job_refresh() to authenticated;

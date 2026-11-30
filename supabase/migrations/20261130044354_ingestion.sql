-- Ingestion, closed and expired postings, internship months, and the miss log.

alter table public.jobs add column expires_at timestamptz;
alter table public.boards add column last_attempt_at timestamptz;
alter table public.profiles add column internship_months int not null default 0
  check (internship_months between 0 and 600);
grant update (internship_months) on public.profiles to authenticated;

drop index public.companies_name_idx;
create unique index companies_name_unique_idx on public.companies (lower(name));

-- A posting is closed when ingestion stopped seeing it or its own end date passed.
create function public.job_is_closed(closed_at timestamptz, expires_at timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select closed_at is not null or (expires_at is not null and expires_at <= now())
$$;
grant execute on function public.job_is_closed(timestamptz, timestamptz) to authenticated, service_role;

---------------------------------------------------------------- closed jobs can't be run
create or replace function public.create_run(uid uuid, jid uuid, run_by public.run_trigger default 'manual')
returns uuid
language plpgsql set search_path = '' as $$
declare
  target record;
  new_id uuid;
begin
  select j.company_id, j.created_by, j.closed_at, j.expires_at into target
  from public.jobs j where j.id = jid;
  if not found or (target.created_by is not null and target.created_by <> uid) then
    raise exception 'job_not_found';
  end if;
  if public.job_is_closed(target.closed_at, target.expires_at) then
    raise exception 'job_closed';
  end if;
  if run_by = 'auto'
     and exists (select 1 from public.profiles p where p.id = uid and p.autopilot_paused) then
    raise exception 'autopilot_paused';
  end if;
  if public.is_company_blocked(uid, target.company_id) then
    raise exception 'company_blocked';
  end if;
  if not public.consume_run(uid) then
    raise exception 'run_limit_reached';
  end if;

  insert into public.runs (user_id, job_id, trigger)
  values (uid, jid, run_by)
  returning id into new_id;

  return new_id;
end $$;

---------------------------------------------------------------- jobs feed
drop view public.job_feed;
create view public.job_feed with (security_invoker = true) as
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
  c.id as company_id,
  c.name as company_name,
  c.size as company_size,
  public.job_is_closed(j.closed_at, j.expires_at) as is_closed,
  exists (
    select 1 from public.runs r
    where r.job_id = j.id and r.user_id = m.user_id and r.status <> 'failed'
  ) as already_run,
  public.is_company_blocked(m.user_id, c.id) as blocked,
  -- The same role from the employer's own board replaces an aggregator's copy.
  (
    j.source = 'instahyre' and j.fingerprint is not null and exists (
      select 1 from public.jobs a
      where a.fingerprint = j.fingerprint and a.source <> 'instahyre'
        and a.created_by is null and a.closed_at is null
    )
  ) as is_duplicate
from public.job_matches m
join public.jobs j on j.id = m.job_id
join public.companies c on c.id = j.company_id;

revoke all on public.job_feed from anon, authenticated;
grant select on public.job_feed to authenticated, service_role;

---------------------------------------------------------------- ingestion writes
-- Upserts one board's jobs in a single statement per table. Safe to repeat.
create function public.ingest_save(target_board uuid, jobs jsonb, seen text[])
returns table (added int, updated int)
language plpgsql set search_path = '' as $$
declare
  provider public.job_source;
begin
  select b.provider into strict provider from public.boards b where b.id = target_board;

  insert into public.companies (name, size)
  select distinct on (lower(j ->> 'company')) j ->> 'company', (j ->> 'companySize')::int
  from jsonb_array_elements(jobs) j
  on conflict (lower(name)) do update set size = coalesce(excluded.size, public.companies.size);

  -- A domain is only recorded if no other company already has it.
  update public.companies c set domain = d.domain
  from (
    select distinct on (j ->> 'companyDomain') lower(j ->> 'company') as name, j ->> 'companyDomain' as domain
    from jsonb_array_elements(jobs) j
    where coalesce(j ->> 'companyDomain', '') <> ''
  ) d
  where lower(c.name) = d.name and c.domain is null
    and not exists (select 1 from public.companies other where other.domain = d.domain);

  return query
  with incoming as (
    select distinct on (j ->> 'externalId')
      j ->> 'externalId' as external_id,
      c.id as company_id,
      j ->> 'title' as title,
      coalesce(array(select jsonb_array_elements_text(j -> 'locations')), '{}') as locations,
      (j ->> 'remote')::boolean as remote,
      j ->> 'employmentType' as employment_type,
      (j ->> 'expMin')::int as exp_min,
      (j ->> 'expMax')::int as exp_max,
      (j ->> 'salaryMinInr')::bigint as salary_min_inr,
      (j ->> 'salaryMaxInr')::bigint as salary_max_inr,
      coalesce(array(select jsonb_array_elements_text(j -> 'skills')), '{}') as skills,
      j ->> 'description' as description,
      j ->> 'url' as url,
      j ->> 'applyUrl' as apply_url,
      (j ->> 'postedAt')::timestamptz as posted_at,
      (j ->> 'expiresAt')::timestamptz as expires_at,
      j ->> 'fingerprint' as fingerprint,
      md5(concat_ws('|', j ->> 'title', j ->> 'description', j ->> 'locations', j ->> 'url')) as content_hash
    from jsonb_array_elements(jobs) j
    join public.companies c on lower(c.name) = lower(j ->> 'company')
    where j ->> 'url' ~* '^https?://'
  ),
  before as (
    select e.external_id, e.content_hash from public.jobs e
    where e.source = provider and e.external_id in (select i.external_id from incoming i)
  ),
  written as (
    insert into public.jobs as e (
      source, external_id, board_id, company_id, title, locations, remote, employment_type,
      exp_min, exp_max, salary_min_inr, salary_max_inr, skills, description, url, apply_url,
      posted_at, expires_at, fingerprint, content_hash)
    select provider, i.external_id, target_board, i.company_id, i.title, i.locations, i.remote,
      i.employment_type, i.exp_min,
      case when i.exp_min is not null and i.exp_max < i.exp_min then null else i.exp_max end,
      i.salary_min_inr, i.salary_max_inr, i.skills, i.description, i.url, i.apply_url,
      i.posted_at, i.expires_at, i.fingerprint, i.content_hash
    from incoming i
    on conflict (source, external_id) do update set
      board_id = excluded.board_id,
      title = excluded.title,
      locations = excluded.locations,
      remote = excluded.remote,
      employment_type = excluded.employment_type,
      -- A run without the detail page keeps what an earlier one read.
      description = coalesce(excluded.description, e.description),
      exp_min = case when excluded.description is null then e.exp_min else excluded.exp_min end,
      exp_max = case when excluded.description is null then e.exp_max else excluded.exp_max end,
      salary_min_inr = coalesce(excluded.salary_min_inr, e.salary_min_inr),
      salary_max_inr = coalesce(excluded.salary_max_inr, e.salary_max_inr),
      skills = case when excluded.description is null and cardinality(excluded.skills) = 0 then e.skills else excluded.skills end,
      url = excluded.url,
      apply_url = excluded.apply_url,
      posted_at = coalesce(e.posted_at, excluded.posted_at),
      expires_at = excluded.expires_at,
      fingerprint = excluded.fingerprint,
      content_hash = excluded.content_hash,
      last_seen_at = now(),
      closed_at = null
    returning e.external_id, e.content_hash
  )
  select
    (count(*) filter (where b.external_id is null))::int,
    (count(*) filter (where b.external_id is not null and b.content_hash is distinct from w.content_hash))::int
  from written w left join before b using (external_id);

  -- Listed but not re-read this time still counts as seen.
  update public.jobs e set last_seen_at = now(), closed_at = null
  where e.board_id = target_board and e.external_id = any (seen);
end $$;

create function public.ingest_close_missing(target_board uuid, grace_days int)
returns int
language plpgsql set search_path = '' as $$
declare
  closed int;
begin
  update public.jobs e set closed_at = now()
  where e.board_id = target_board and e.closed_at is null
    and e.last_seen_at < now() - make_interval(days => grace_days);
  get diagnostics closed = row_count;
  return closed;
end $$;

revoke execute on function public.ingest_save(uuid, jsonb, text[]) from public, anon, authenticated;
revoke execute on function public.ingest_close_missing(uuid, int) from public, anon, authenticated;
grant execute on function public.ingest_save(uuid, jsonb, text[]) to service_role;
grant execute on function public.ingest_close_missing(uuid, int) to service_role;

insert into public.boards (provider, board, company_name, added_by) values
  ('instahyre', '1', '', 'seed'),
  ('instahyre', '2', '', 'seed'),
  ('instahyre', '3', '', 'seed')
on conflict do nothing;

---------------------------------------------------------------- learning loop
-- Words the rules didn't recognise. Terms only: never a sentence from anyone's resume or mail.
create table public.rules_misses (
  kind text not null check (kind in ('resume_heading', 'skill', 'location')),
  term text not null check (char_length(term) between 1 and 60),
  hits int not null default 1,
  last_seen_at timestamptz not null default now(),
  primary key (kind, term)
);
create index rules_misses_common_idx on public.rules_misses (hits desc);
alter table public.rules_misses enable row level security;
revoke all on public.rules_misses from anon, authenticated;
grant all on public.rules_misses to service_role;

---------------------------------------------------------------- schedules
-- Calls an Edge Function. Does nothing until the two Vault secrets are set (see README).
create function private.invoke_function(name text, body jsonb default '{}'::jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  secret text;
begin
  select decrypted_secret into base from vault.decrypted_secrets where vault.decrypted_secrets.name = 'project_url';
  select decrypted_secret into secret from vault.decrypted_secrets where vault.decrypted_secrets.name = 'cron_secret';
  if base is null or secret is null then
    return;
  end if;
  perform net.http_post(
    url := base || '/functions/v1/' || invoke_function.name,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', secret),
    body := invoke_function.body,
    timeout_milliseconds := 5000
  );
end $$;
revoke execute on function private.invoke_function(text, jsonb) from public;

-- One provider per half hour overnight in India (times here are UTC), repeating
-- every 5 minutes so a long list continues across Edge Function time limits.
select cron.schedule('ingest-instahyre',  '30-55/5 20 * * *', $$select private.invoke_function('ingest', '{"provider":"instahyre"}')$$);
select cron.schedule('ingest-keka',       '0-25/5 21 * * *',  $$select private.invoke_function('ingest', '{"provider":"keka"}')$$);
select cron.schedule('ingest-greenhouse', '30-55/5 21 * * *', $$select private.invoke_function('ingest', '{"provider":"greenhouse"}')$$);
select cron.schedule('ingest-lever',      '0-25/5 22 * * *',  $$select private.invoke_function('ingest', '{"provider":"lever"}')$$);
select cron.schedule('ingest-ashby',      '30-55/5 22 * * *', $$select private.invoke_function('ingest', '{"provider":"ashby"}')$$);
select cron.schedule('ingest-recruitee',  '0-25/5 23 * * *',  $$select private.invoke_function('ingest', '{"provider":"recruitee"}')$$);
select cron.schedule('ingest-zoho',       '30-45/5 23 * * *', $$select private.invoke_function('ingest', '{"provider":"zoho"}')$$);
select cron.schedule('ingest-freshteam',  '0-25/5 0 * * *',   $$select private.invoke_function('ingest', '{"provider":"freshteam"}')$$);

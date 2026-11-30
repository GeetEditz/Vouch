-- Only live jobs, demo data kept apart, a privacy-safe miss log and the experience line.

---------------------------------------------------------------- demo data
alter table public.profiles add column is_demo boolean not null default false;
alter table public.companies add column is_demo boolean not null default false;
alter table public.jobs add column is_demo boolean not null default false;
alter table public.contacts add column is_demo boolean not null default false;
alter table public.boards add column is_demo boolean not null default false;

-- Set when a user typed or pasted the company; only they see it.
alter table public.companies add column created_by uuid references auth.users (id) on delete cascade;
create index companies_created_by_idx on public.companies (created_by) where created_by is not null;

-- A fictional or private company must never absorb a real one with the same name.
drop index public.companies_name_unique_idx;
create unique index companies_name_unique_idx on public.companies (lower(name), is_demo) where created_by is null;

drop policy companies_read on public.companies;
create policy companies_read on public.companies
  for select to authenticated
  using (
    (created_by is null or created_by = (select auth.uid()))
    and (
      not is_demo
      or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_demo)
    )
  );

drop policy jobs_read on public.jobs;
create policy jobs_read on public.jobs
  for select to authenticated
  using (
    (created_by is null or created_by = (select auth.uid()))
    and (
      not is_demo
      or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_demo)
    )
  );

---------------------------------------------------------------- freshness
alter table public.jobs add column verified_at timestamptz;
-- Set when a page check, not a listing, found the job closed.
alter table public.jobs add column closed_by_check boolean not null default false;
create index jobs_open_seen_idx on public.jobs (board_id, last_seen_at) where closed_at is null;

-- Pasted and demo jobs have no crawl, so they are exempt and checked before any run.
create function public.job_is_fresh(
  source public.job_source, last_seen_at timestamptz, verified_at timestamptz, exempt boolean)
returns boolean language sql stable set search_path = '' as $$
  select exempt or greatest(last_seen_at, verified_at) >
    now() - case when source = 'instahyre' then interval '72 hours' else interval '24 hours' end
$$;
grant execute on function public.job_is_fresh(public.job_source, timestamptz, timestamptz, boolean)
  to authenticated, service_role;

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
  greatest(j.last_seen_at, j.verified_at) as verified_at,
  c.id as company_id,
  c.name as company_name,
  c.size as company_size,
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
        and public.job_is_fresh(a.source, a.last_seen_at, a.verified_at, a.is_demo)
    )
  ) as is_duplicate
from public.job_matches m
join public.jobs j on j.id = m.job_id
join public.companies c on c.id = j.company_id
-- Closed and stale jobs stay in the table for history; they are never offered.
where not public.job_is_closed(j.closed_at, j.expires_at)
  and public.job_is_fresh(j.source, j.last_seen_at, j.verified_at, j.is_demo or j.created_by is not null);

revoke all on public.job_feed from anon, authenticated;
grant select on public.job_feed to authenticated, service_role;

create or replace function public.create_run(uid uuid, jid uuid, run_by public.run_trigger default 'manual')
returns uuid
language plpgsql set search_path = '' as $$
declare
  target record;
  new_id uuid;
begin
  select j.company_id, j.created_by, j.closed_at, j.expires_at, j.is_demo into target
  from public.jobs j where j.id = jid;
  if not found
     or (target.created_by is not null and target.created_by <> uid)
     or (target.is_demo and not exists (select 1 from public.profiles p where p.id = uid and p.is_demo)) then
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

---------------------------------------------------------------- ingestion writes
create or replace function public.ingest_save(target_board uuid, jobs jsonb, seen text[])
returns table (added int, updated int)
language plpgsql set search_path = '' as $$
declare
  provider public.job_source;
begin
  select b.provider into strict provider from public.boards b where b.id = target_board;

  insert into public.companies (name, size)
  select distinct on (lower(j ->> 'company')) j ->> 'company', (j ->> 'companySize')::int
  from jsonb_array_elements(jobs) j
  on conflict (lower(name), is_demo) where created_by is null do update set size = coalesce(excluded.size, public.companies.size);

  -- A domain is only recorded if no other company already has it.
  update public.companies c set domain = d.domain
  from (
    select distinct on (j ->> 'companyDomain') lower(j ->> 'company') as name, j ->> 'companyDomain' as domain
    from jsonb_array_elements(jobs) j
    where coalesce(j ->> 'companyDomain', '') <> ''
  ) d
  where lower(c.name) = d.name and not c.is_demo and c.created_by is null and c.domain is null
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
      md5(concat_ws('|', j ->> 'title', j ->> 'locations', j ->> 'url')) as content_hash
    from jsonb_array_elements(jobs) j
    join public.companies c
      on lower(c.name) = lower(j ->> 'company') and not c.is_demo and c.created_by is null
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
      remote = coalesce(excluded.remote, e.remote),
      employment_type = coalesce(excluded.employment_type, e.employment_type),
      -- A listing without the detail page keeps what an earlier detail fetch read.
      description = coalesce(excluded.description, e.description),
      exp_min = case when excluded.description is null then coalesce(e.exp_min, excluded.exp_min) else excluded.exp_min end,
      exp_max = case when excluded.description is null then coalesce(e.exp_max, excluded.exp_max) else excluded.exp_max end,
      salary_min_inr = coalesce(excluded.salary_min_inr, e.salary_min_inr),
      salary_max_inr = coalesce(excluded.salary_max_inr, e.salary_max_inr),
      skills = case
        when excluded.description is null and cardinality(e.skills) > 0 then e.skills
        else excluded.skills end,
      url = excluded.url,
      apply_url = coalesce(excluded.apply_url, e.apply_url),
      posted_at = coalesce(e.posted_at, excluded.posted_at),
      expires_at = coalesce(excluded.expires_at, case when excluded.description is null then e.expires_at end),
      fingerprint = excluded.fingerprint,
      content_hash = excluded.content_hash
    returning e.external_id, e.content_hash
  )
  select
    (count(*) filter (where b.external_id is null))::int,
    (count(*) filter (where b.external_id is not null and b.content_hash is distinct from w.content_hash))::int
  from written w left join before b using (external_id);

  -- Everything the listing showed was seen now. An aggregator listing can lag
  -- behind its own job page, so a page check's "closed" outranks it.
  update public.jobs e set
    last_seen_at = now(),
    closed_at = case when e.closed_by_check and provider = 'instahyre' then e.closed_at end,
    closed_by_check = e.closed_by_check and provider = 'instahyre'
  where e.source = provider
    and (e.external_id = any (seen) or e.external_id in (select j ->> 'externalId' from jsonb_array_elements(jobs) j));
end $$;

-- Full listings only, and only after a successful crawl: what's missing is gone.
drop function public.ingest_close_missing(uuid, int);
create function public.ingest_close_missing(target_board uuid, seen text[])
returns int
language plpgsql set search_path = '' as $$
declare
  closed int;
begin
  update public.jobs e set closed_at = now()
  where e.board_id = target_board and e.closed_at is null and not (e.external_id = any (seen));
  get diagnostics closed = row_count;
  return closed;
end $$;

-- Partial listings (aggregators): close what hasn't been seen for a while.
create function public.ingest_close_stale(target_board uuid, days int)
returns int
language plpgsql set search_path = '' as $$
declare
  closed int;
begin
  update public.jobs e set closed_at = now()
  where e.board_id = target_board and e.closed_at is null
    and e.last_seen_at < now() - make_interval(days => days);
  get diagnostics closed = row_count;
  return closed;
end $$;

create function public.close_expired_jobs()
returns int
language plpgsql set search_path = '' as $$
declare
  closed int;
begin
  update public.jobs e set closed_at = now()
  where e.closed_at is null and e.expires_at <= now();
  get diagnostics closed = row_count;
  return closed;
end $$;

create function public.mark_job_closed(jid uuid)
returns void language sql set search_path = '' as $$
  update public.jobs set closed_at = coalesce(closed_at, now()), closed_by_check = true, verified_at = now()
  where id = jid
$$;

create function public.mark_job_live(jid uuid)
returns void language sql set search_path = '' as $$
  update public.jobs set closed_at = null, closed_by_check = false, verified_at = now() where id = jid
$$;

-- The job closed before its emails went out: cancel them and say so.
create function public.cancel_run_for_closed_job(rid uuid)
returns int
language plpgsql set search_path = '' as $$
declare
  cancelled int;
  owner uuid;
begin
  select user_id into owner from public.runs where id = rid for update;
  if not found then
    return 0;
  end if;

  update public.outreach set status = 'cancelled'
  where run_id = rid and status in ('draft', 'scheduled');
  get diagnostics cancelled = row_count;

  -- A conversation already under way keeps its status.
  update public.runs set status = 'job_closed' where id = rid and status not in ('replied', 'job_closed');
  if found then
    insert into public.run_events (run_id, user_id, type, message)
    values (rid, owner, 'job_closed', 'The job closed, so unsent emails were cancelled.');
  end if;
  return cancelled;
end $$;

-- Boards found in job links wait as 'pending'. A retired or rejected board stays that way.
create function public.discover_boards(candidates jsonb)
returns int
language plpgsql set search_path = '' as $$
declare
  added int;
begin
  insert into public.boards (provider, board, region, company_name, status, added_by)
  select distinct on (f ->> 'provider', f ->> 'board', f ->> 'region')
    (f ->> 'provider')::public.job_source, lower(f ->> 'board'), coalesce(f ->> 'region', ''),
    coalesce(f ->> 'company', ''), 'pending', 'discovery'
  from jsonb_array_elements(candidates) f
  where not exists (
    select 1 from public.boards b
    where b.provider = (f ->> 'provider')::public.job_source
      and b.board = lower(f ->> 'board') and b.region = coalesce(f ->> 'region', '')
  )
  on conflict do nothing;
  get diagnostics added = row_count;
  return added;
end $$;

alter table public.ingest_runs add column updated_at timestamptz not null default now();
alter table public.ingest_runs add column detail_used int not null default 0;

---------------------------------------------------------------- miss log
-- Single unrecognised terms with the engine and category. Nothing identifies anyone.
drop table public.rules_misses;
create table public.rules_misses (
  engine text not null check (engine in ('resume_parser', 'job_ingest', 'job_page')),
  category text not null check (category in ('skill', 'location')),
  term text not null check (char_length(term) between 2 and 40 and term !~ '[@/\\:]' and term !~ '[0-9]{4}'),
  hits int not null default 1,
  last_seen_at timestamptz not null default now(),
  primary key (engine, category, term)
);
create index rules_misses_common_idx on public.rules_misses (hits desc);
alter table public.rules_misses enable row level security;
revoke all on public.rules_misses from anon, authenticated;
grant all on public.rules_misses to service_role;

create function public.record_misses(from_engine text, in_category text, terms text[])
returns void language sql set search_path = '' as $$
  insert into public.rules_misses as m (engine, category, term)
  select distinct from_engine, in_category, lower(t)
  from unnest(terms) t
  where char_length(t) between 2 and 40 and t !~ '[@/\\:]' and t !~ '[0-9]{4}'
  on conflict (engine, category, term) do update set hits = m.hits + 1, last_seen_at = now()
$$;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'ingest_close_missing(uuid, text[])', 'ingest_close_stale(uuid, int)', 'close_expired_jobs()',
    'mark_job_closed(uuid)', 'mark_job_live(uuid)', 'cancel_run_for_closed_job(uuid)',
    'discover_boards(jsonb)', 'record_misses(text, text, text[])'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', fn);
    execute format('grant execute on function public.%s to service_role', fn);
  end loop;
end $$;

---------------------------------------------------------------- experience line
-- Replaces the sentence that could say "0 years". Keep in step with lib/templates.ts.
update public.templates set body = replace(
  body, 'currently a {{my_headline}} with {{my_experience_years}} years of experience', '{{experience_line}}');

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      ''
    )
  );

  insert into public.settings (user_id) values (new.id);

  -- Keep in step with lib/templates.ts (checked by a unit test).
  insert into public.templates (user_id, kind, subject, body, attach_resume, ai_personalise) values
  (
    new.id, 'referral',
    'Referral request — {{job_title}} at {{company_name}}',
    E'Hi {{employee_first_name}},\n\nI''m {{my_name}}, {{experience_line}}. I''m applying for {{job_title}} at {{company_name}} and was hoping you might refer me.\n\nJob link: {{job_link}}\n\nThanks,\n{{my_name}}',
    true, true
  ),
  (
    new.id, 'followup',
    'Re: Referral request — {{job_title}} at {{company_name}}',
    E'Hello {{employee_first_name}},\n\nI wanted to follow up on my last email regarding the {{job_title}} role. Please let me know your thoughts whenever convenient.\n\nThanks,\n{{my_name}}',
    false, false
  );

  return new;
end $$;

---------------------------------------------------------------- schedules
select cron.unschedule(jobname) from cron.job where jobname like 'ingest-%' or jobname = 'compute-matches';

-- ATS boards every 4 hours, staggered by provider; the aggregator every 2.
select cron.schedule('ingest-greenhouse', '0 */4 * * *',  $$select private.invoke_function('ingest', '{"provider":"greenhouse"}')$$);
select cron.schedule('ingest-lever',      '8 */4 * * *',  $$select private.invoke_function('ingest', '{"provider":"lever"}')$$);
select cron.schedule('ingest-ashby',      '16 */4 * * *', $$select private.invoke_function('ingest', '{"provider":"ashby"}')$$);
select cron.schedule('ingest-keka',       '24 */4 * * *', $$select private.invoke_function('ingest', '{"provider":"keka"}')$$);
select cron.schedule('ingest-recruitee',  '32 */4 * * *', $$select private.invoke_function('ingest', '{"provider":"recruitee"}')$$);
select cron.schedule('ingest-zoho',       '40 */4 * * *', $$select private.invoke_function('ingest', '{"provider":"zoho"}')$$);
select cron.schedule('ingest-freshteam',  '48 */4 * * *', $$select private.invoke_function('ingest', '{"provider":"freshteam"}')$$);
select cron.schedule('ingest-instahyre',  '4 */2 * * *',  $$select private.invoke_function('ingest', '{"provider":"instahyre"}')$$);
-- Restarts a chain whose last link never ran.
select cron.schedule('ingest-resume', '*/10 * * * *', $$
  select private.invoke_function('ingest', jsonb_build_object('provider', provider, 'runId', id))
  from public.ingest_runs
  where finished_at is null and updated_at < now() - interval '10 minutes'
    and started_at > now() - interval '3 hours'
$$);
select cron.schedule('close-expired-jobs', '55 * * * *', $$select public.close_expired_jobs()$$);
select cron.schedule('compute-matches', '*/15 * * * *', $$select private.invoke_function('compute-matches')$$);

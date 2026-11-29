-- Read models for the Activity and Jobs pages, so filtering, sorting and paging
-- happen in the database. security_invoker keeps the caller's RLS in force.

create view public.activity_runs with (security_invoker = true) as
select
  r.id,
  r.user_id,
  row_number() over (partition by r.user_id order by r.created_at, r.id) as run_no,
  r.trigger,
  r.status,
  r.outcome,
  r.error,
  r.created_at,
  greatest(
    r.updated_at,
    coalesce(
      (select max(e.created_at) from public.run_events e where e.run_id = r.id and e.user_id = r.user_id),
      r.updated_at
    )
  ) as last_activity,
  j.id as job_id,
  j.title as job_title,
  j.url as job_url,
  c.id as company_id,
  c.name as company_name,
  exists (
    select 1 from public.outreach o
    where o.run_id = r.id and o.user_id = r.user_id and o.status = 'draft'
  ) as has_draft,
  exists (
    select 1 from public.outreach o
    where o.run_id = r.id and o.user_id = r.user_id and o.kind = 'followup' and o.status = 'scheduled'
  ) as has_followup,
  exists (
    select 1 from public.outreach o
    join public.inbound_messages i on i.user_id = o.user_id and i.gmail_thread_id = o.gmail_thread_id
    where o.run_id = r.id and o.user_id = r.user_id
  ) as has_response,
  exists (
    select 1 from public.outreach o
    join public.inbound_messages i on i.user_id = o.user_id and i.gmail_thread_id = o.gmail_thread_id
    join public.auto_reply_actions a on a.inbound_id = i.id and a.user_id = i.user_id
    where o.run_id = r.id and o.user_id = r.user_id and a.status = 'needs_user'
  ) as needs_you
from public.runs r
join public.jobs j on j.id = r.job_id
join public.companies c on c.id = j.company_id;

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
  exists (
    select 1 from public.runs r
    where r.job_id = j.id and r.user_id = m.user_id and r.status <> 'failed'
  ) as already_run,
  public.is_company_blocked(m.user_id, c.id) as blocked
from public.job_matches m
join public.jobs j on j.id = m.job_id
join public.companies c on c.id = j.company_id
where j.closed_at is null;

revoke all on public.activity_runs, public.job_feed from anon, authenticated;
grant select on public.activity_runs, public.job_feed to authenticated;
grant select on public.activity_runs, public.job_feed to service_role;

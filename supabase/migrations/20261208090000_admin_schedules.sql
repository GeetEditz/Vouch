-- The admin pages show what the scheduler runs and how its last run went.
-- Read-only, and callable only by the server's service role.
create function public.admin_schedules()
returns table (jobname text, schedule text, active boolean, last_start timestamptz, last_end timestamptz, last_status text)
language sql stable security definer set search_path = '' as $$
  select j.jobname::text, j.schedule::text, j.active, d.start_time, d.end_time, d.status::text
  from cron.job j
  left join lateral (
    select r.start_time, r.end_time, r.status
    from cron.job_run_details r
    where r.jobid = j.jobid
    order by r.start_time desc
    limit 1
  ) d on true
  order by j.jobname
$$;

revoke execute on function public.admin_schedules() from public, anon, authenticated;
grant execute on function public.admin_schedules() to service_role;

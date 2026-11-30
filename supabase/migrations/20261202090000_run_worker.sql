-- The run worker: claiming queued runs, and its schedule.

-- Takes one run to work on, so two workers can't process the same one. A run
-- left mid-way for five minutes is taken again; the worker is safe to repeat.
create function public.claim_run(only_run uuid default null)
returns setof public.runs
language sql set search_path = '' as $$
  update public.runs set status = 'finding_people', locked_at = now()
  where id = (
    select r.id from public.runs r
    where (only_run is null or r.id = only_run)
      and (
        r.status = 'queued'
        or (r.status in ('finding_people', 'finding_emails', 'drafting')
            and r.locked_at < now() - interval '5 minutes')
      )
    order by r.created_at
    for update skip locked
    limit 1
  )
  returning *
$$;

revoke execute on function public.claim_run(uuid) from public, anon, authenticated;
grant execute on function public.claim_run(uuid) to service_role;

-- Picks up runs the app didn't finish. Does nothing until the Vault secrets are set.
select cron.schedule('process-run', '* * * * *', $$
  select private.invoke_function('process-run')
  from public.runs
  where status = 'queued'
     or (status in ('finding_people', 'finding_emails', 'drafting') and locked_at < now() - interval '5 minutes')
  limit 1
$$);

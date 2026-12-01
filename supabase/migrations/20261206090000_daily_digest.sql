-- One in-app summary each evening, at 19:30 in the user's own timezone.
create function private.daily_digest(at timestamptz default now()) returns int
language plpgsql security definer set search_path = '' as $$
declare
  made int;
begin
  with due as (
    select p.id, date_trunc('day', at at time zone p.timezone) at time zone p.timezone as day_start
    from public.profiles p
    where p.onboarded
      and extract(hour from at at time zone p.timezone) = 19
      and not exists (
        select 1 from public.notifications n
        where n.user_id = p.id and n.type = 'daily_digest' and n.created_at > at - interval '20 hours')
  ), counted as (
    select d.id,
      (select count(*) from public.runs r where r.user_id = d.id and r.created_at >= d.day_start) as runs,
      (select count(*) from public.outreach o where o.user_id = d.id and o.sent_at >= d.day_start) as sent,
      (select count(*) from public.outreach o where o.user_id = d.id and o.status = 'draft' and o.kind <> 'followup') as drafts,
      (select count(*) from public.outreach o where o.user_id = d.id and o.status = 'draft' and o.kind = 'followup' and o.scheduled_for <= at) as followups
    from due d
  )
  insert into public.notifications (user_id, type, title, body, link, created_at)
  select id, 'daily_digest', 'Today in Vouch',
    format('Runs: %s. Emails sent: %s. Drafts waiting: %s. Follow-ups to check: %s.', runs, sent, drafts, followups),
    '/dashboard', at
  from counted
  -- A quiet day with nothing waiting says nothing.
  where runs + sent + drafts + followups > 0;
  get diagnostics made = row_count;
  return made;
end $$;

revoke execute on function private.daily_digest(timestamptz) from public;
grant execute on function private.daily_digest(timestamptz) to service_role;

-- Hourly at :00 UTC and :30, which covers timezones offset by half an hour.
select cron.schedule('daily-digest', '0,30 * * * *', $$select private.daily_digest()$$);

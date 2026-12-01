-- Emailing the evening summary to people who asked for it.
alter table public.notifications add column emailed_at timestamptz;
create index notifications_digest_pending_idx on public.notifications (created_at)
  where type = 'daily_digest' and emailed_at is null;

-- The sender is woken only while a fresh summary is waiting.
select cron.schedule('email-summaries', '5,35 * * * *', $$
  select private.invoke_function('send-scheduled')
  from public.notifications
  where type = 'daily_digest' and emailed_at is null and created_at > now() - interval '2 hours'
  limit 1
$$);

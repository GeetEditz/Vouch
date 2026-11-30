-- Claiming emails to send. Nothing is sent unless the worker has sending switched on.

-- One due email per user, so one person's mail is never sent in parallel.
create function public.claim_outreach(max_users int default 20)
returns setof public.outreach
language plpgsql set search_path = '' as $$
declare
  candidate record;
  claimed public.outreach;
begin
  -- A send interrupted mid-way may or may not have left. It is never retried.
  update public.outreach set status = 'failed', error = 'Delivery unknown. Check your Sent folder.'
  where status = 'scheduled' and locked_at < now() - interval '10 minutes';

  for candidate in
    select distinct on (o.user_id) o.id
    from public.outreach o
    join public.profiles p on p.id = o.user_id and not p.autopilot_paused
    join public.connected_accounts a on a.user_id = o.user_id and a.provider = 'google' and a.status = 'active'
    where o.status = 'scheduled' and o.scheduled_for <= now() and o.locked_at is null
      and not exists (
        select 1 from public.outreach busy where busy.user_id = o.user_id and busy.status = 'scheduled' and busy.locked_at is not null)
    order by o.user_id, o.scheduled_for
    limit max_users
  loop
    begin
      update public.outreach set locked_at = now()
      where id = candidate.id and status = 'scheduled' and locked_at is null
      returning * into claimed;
      if found then
        return next claimed;
      end if;
    exception when raise_exception then
      -- The rules no longer allow it (suppressed, replied, unverified).
      update public.outreach set status = 'cancelled', error = sqlerrm where id = candidate.id;
    end;
  end loop;
end $$;

revoke execute on function public.claim_outreach(int) from public, anon, authenticated;
grant execute on function public.claim_outreach(int) to service_role;

select cron.schedule('send-scheduled', '* * * * *', $$
  select private.invoke_function('send-scheduled')
  from public.outreach
  where status = 'scheduled' and scheduled_for <= now()
  limit 1
$$);

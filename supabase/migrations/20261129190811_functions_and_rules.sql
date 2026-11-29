-- Functions, triggers and the outreach hard rules.

---------------------------------------------------------------- housekeeping

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_updated before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger settings_updated before update on public.settings
  for each row execute function private.set_updated_at();
create trigger templates_updated before update on public.templates
  for each row execute function private.set_updated_at();
create trigger connected_accounts_updated before update on public.connected_accounts
  for each row execute function private.set_updated_at();
create trigger companies_updated before update on public.companies
  for each row execute function private.set_updated_at();
create trigger runs_updated before update on public.runs
  for each row execute function private.set_updated_at();
create trigger outreach_updated before update on public.outreach
  for each row execute function private.set_updated_at();
create trigger auto_reply_updated before update on public.auto_reply_actions
  for each row execute function private.set_updated_at();

create function private.check_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'unknown timezone: %', new.timezone using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger profiles_timezone before insert or update of timezone on public.profiles
  for each row execute function private.check_timezone();

---------------------------------------------------------------- signup

-- User metadata is only used to prefill the display name, never for authorisation.
create function private.handle_new_user() returns trigger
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
    E'Hi {{employee_first_name}},\n\nI''m {{my_name}}, currently a {{my_headline}} with {{my_experience_years}} years of experience. I''m applying for {{job_title}} at {{company_name}} and was hoping you might refer me.\n\nJob link: {{job_link}}\n\nThanks,\n{{my_name}}',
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

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

---------------------------------------------------------------- limits

-- "Today" in the user's own timezone. Runs with the caller's rights, so RLS applies.
create function public.user_today(uid uuid) returns date
language sql stable set search_path = '' as $$
  select (now() at time zone coalesce(
    (select p.timezone from public.profiles p where p.id = uid), 'Asia/Kolkata'
  ))::date
$$;

-- The limits that apply right now. No row when the plan has expired: nothing
-- runs or sends until it is renewed.
create function private.active_limits(uid uuid) returns setof public.plan_limits
language sql stable set search_path = '' as $$
  select l.* from public.profiles p
  join public.plan_limits l on l.plan = p.plan
  where p.id = uid and (p.plan_expires_at is null or p.plan_expires_at > now())
$$;

-- Atomic check-and-increment against the plan limit. False when the limit is reached.
create function public.consume_run(uid uuid) returns boolean
language plpgsql set search_path = '' as $$
declare
  run_limit int;
begin
  select l.runs_per_day into run_limit from private.active_limits(uid) l;

  if coalesce(run_limit, 0) <= 0 then
    return false;
  end if;

  insert into public.usage_daily as u (user_id, day, runs_used)
  values (uid, public.user_today(uid), 1)
  on conflict (user_id, day) do update
    set runs_used = u.runs_used + 1
    where u.runs_used < run_limit;

  return found;
end $$;

-- Today's real send cap: the lowest of the user's setting, the plan, the warm-up
-- for a newly connected mailbox, and 40. Zero without a working Gmail connection.
create function public.effective_email_cap(uid uuid, user_cap int) returns int
language sql stable set search_path = '' as $$
  select coalesce((
    select least(
      greatest(coalesce(user_cap, 25), 0),
      l.daily_email_cap,
      case
        -- Day 1 is the day the mailbox was connected, in the user's timezone.
        when public.user_today(uid) - (a.connected_at at time zone p.timezone)::date < 3 then 10
        when public.user_today(uid) - (a.connected_at at time zone p.timezone)::date < 7 then 20
        else 40
      end,
      40
    )
    from public.profiles p
    cross join private.active_limits(uid) l
    join public.connected_accounts a
      on a.user_id = p.id and a.provider = 'google' and a.status = 'active'
    where p.id = uid
  ), 0)
$$;

-- Reserve one send. False when paused, expired, disconnected or at today's cap.
create function public.reserve_email_send(uid uuid, cap int) returns boolean
language plpgsql set search_path = '' as $$
declare
  effective int := public.effective_email_cap(uid, cap);
begin
  if effective <= 0
     or exists (select 1 from public.profiles p where p.id = uid and p.autopilot_paused) then
    return false;
  end if;

  insert into public.usage_daily as u (user_id, day, emails_sent)
  values (uid, public.user_today(uid), 1)
  on conflict (user_id, day) do update
    set emails_sent = u.emails_sent + 1
    where u.emails_sent < effective;

  return found;
end $$;

-- Reserve one AI call against the plan's daily total. False means "use rules".
create function public.consume_ai_call(uid uuid, ai_feature text) returns boolean
language plpgsql set search_path = '' as $$
declare
  call_limit int;
  today date := public.user_today(uid);
  used int;
begin
  select l.ai_actions_per_day into call_limit from private.active_limits(uid) l;
  if coalesce(call_limit, 0) <= 0 then
    return false;
  end if;

  -- The limit spans features, so serialise this user's reservations.
  perform pg_advisory_xact_lock(hashtextextended('ai_usage:' || uid::text, 0));
  select coalesce(sum(a.calls), 0) into used
  from public.ai_usage a where a.user_id = uid and a.day = today;
  if used >= call_limit then
    return false;
  end if;

  insert into public.ai_usage as u (user_id, day, feature, calls)
  values (uid, today, ai_feature, 1)
  on conflict (user_id, day, feature) do update set calls = u.calls + 1;
  return true;
end $$;

create function public.is_company_blocked(uid uuid, cid uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1
    from public.blocked_companies b
    join public.companies c on c.id = cid
    where b.user_id = uid
      and (
        (b.domain is not null and b.domain <> '' and b.domain = c.domain)
        or (b.name <> '' and lower(b.name) = lower(c.name))
      )
  )
$$;

-- Consume a run and create it in one transaction, so a failed insert refunds the run.
create function public.create_run(uid uuid, jid uuid, run_by public.run_trigger default 'manual')
returns uuid
language plpgsql set search_path = '' as $$
declare
  target record;
  new_id uuid;
begin
  select j.company_id, j.created_by into target from public.jobs j where j.id = jid;
  if not found or (target.created_by is not null and target.created_by <> uid) then
    raise exception 'job_not_found';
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

---------------------------------------------------------------- outreach hard rules

create function private.company_has_replied(uid uuid, cid uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1
    from public.inbound_messages i
    join public.outreach o on o.user_id = i.user_id and o.gmail_thread_id = i.gmail_thread_id
    join public.contacts c on c.id = o.contact_id
    where i.user_id = uid and c.company_id = cid
  )
$$;

-- security definer: users may edit their own drafts, and the checks must be able
-- to read the global suppression list, which users cannot.
create function private.enforce_outreach_rules() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  contact_email text;
  contact_status public.email_status;
  contact_company uuid;
  thread text;
  referral_count int;
  becoming_sendable boolean;
begin
  if tg_op = 'UPDATE' then
    if (new.user_id, new.kind, new.contact_id, new.run_id, new.to_email, new.followup_index)
       is distinct from
       (old.user_id, old.kind, old.contact_id, old.run_id, old.to_email, old.followup_index) then
      raise exception 'outreach recipient and type cannot change';
    end if;
    if old.status = 'cancelled' and new.status <> 'cancelled' then
      raise exception 'cancelled outreach cannot be revived';
    end if;
    -- A sent email is history. It may only be marked failed (bounce).
    if old.status = 'sent' and (
      new.status not in ('sent', 'failed')
      or (new.subject, new.body) is distinct from (old.subject, old.body)
    ) then
      raise exception 'sent outreach cannot be changed';
    end if;
  end if;

  if new.contact_id is not null then
    select c.email, c.email_status, c.company_id
      into contact_email, contact_status, contact_company
    from public.contacts c where c.id = new.contact_id;
  end if;

  if tg_op = 'INSERT' then
    if new.kind in ('referral', 'followup') then
      if contact_email is null then
        raise exception 'contact has no email address';
      end if;
      new.to_email := contact_email;
    else
      new.to_email := lower(new.to_email);
    end if;

    if new.kind = 'referral' then
      -- Lock the run so concurrent inserts cannot both slip under the limit.
      perform 1 from public.runs r where r.id = new.run_id for update;
      select count(*) into referral_count from public.outreach o
      where o.run_id = new.run_id and o.kind = 'referral' and o.status <> 'cancelled';
      if referral_count >= 4 then
        raise exception 'a run may contact at most 4 people';
      end if;
    elsif new.kind = 'followup' then
      select o.gmail_thread_id into thread from public.outreach o
      where o.user_id = new.user_id and o.contact_id = new.contact_id
        and o.kind = 'referral' and o.status = 'sent';
      if thread is null then
        raise exception 'follow-ups need a sent referral thread';
      end if;
      new.gmail_thread_id := thread;
    elsif new.kind = 'auto_reply' then
      if new.gmail_thread_id is null or not exists (
        select 1 from public.outreach o
        where o.user_id = new.user_id and o.gmail_thread_id = new.gmail_thread_id
          and o.kind = 'referral' and o.status = 'sent'
      ) then
        raise exception 'auto-replies are only allowed in threads the agent started';
      end if;
    end if;
  end if;

  -- Checked when something is queued, claimed by a sender, or recorded as sent.
  if tg_op = 'INSERT' then
    becoming_sendable := new.status in ('scheduled', 'sent') or new.locked_at is not null;
  else
    becoming_sendable :=
      (new.status in ('scheduled', 'sent') and old.status not in ('scheduled', 'sent'))
      or (new.locked_at is not null and old.locked_at is null);
  end if;

  if becoming_sendable then
    if exists (select 1 from public.suppression_list s where s.email = new.to_email) then
      raise exception 'recipient is on the suppression list';
    end if;
    if new.kind in ('referral', 'followup') then
      if contact_status is distinct from 'verified' or contact_email is distinct from new.to_email then
        raise exception 'only verified email addresses can be sent to';
      end if;
    end if;
    if new.kind = 'followup' and private.company_has_replied(new.user_id, contact_company) then
      raise exception 'someone at this company already replied';
    end if;
  end if;

  return new;
end $$;

create trigger outreach_rules before insert or update on public.outreach
  for each row execute function private.enforce_outreach_rules();

-- Suppressing an address cancels everything still pending for it.
create function private.cancel_suppressed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.outreach
  set status = 'cancelled', error = 'recipient suppressed'
  where to_email = new.email and status in ('draft', 'scheduled');
  return new;
end $$;

create trigger suppression_cancels after insert on public.suppression_list
  for each row execute function private.cancel_suppressed();

-- A reply stops follow-ups for the whole company; "stop" also suppresses.
create function private.handle_inbound() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.sentiment = 'stop' then
    insert into public.suppression_list (email, reason)
    select addresses.address, 'asked to stop'
    from (
      select new.from_email as address
      union
      select o.to_email from public.outreach o
      where o.user_id = new.user_id and o.gmail_thread_id = new.gmail_thread_id
    ) addresses
    on conflict (email) do nothing;
  end if;

  update public.outreach f
  set status = 'cancelled', error = 'company replied'
  from public.contacts fc
  where f.user_id = new.user_id
    and f.kind = 'followup'
    and f.status in ('draft', 'scheduled')
    and fc.id = f.contact_id
    and fc.company_id in (
      select c.company_id from public.outreach o
      join public.contacts c on c.id = o.contact_id
      where o.user_id = new.user_id and o.gmail_thread_id = new.gmail_thread_id
    );

  return new;
end $$;

create trigger inbound_effects after insert or update of sentiment on public.inbound_messages
  for each row execute function private.handle_inbound();

-- Reading replies: message kinds, company cooldowns, to-dos and the inbox schedule.

alter table public.inbound_messages
  add column kind text not null default 'reply'
  check (kind in ('reply', 'out_of_office', 'bounce', 'ignore', 'suspicious'));

-- Automatic replies and bounces are not "the company replied".
create or replace function private.company_has_replied(uid uuid, cid uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1
    from public.inbound_messages i
    join public.outreach o on o.user_id = i.user_id and o.gmail_thread_id = i.gmail_thread_id
    join public.contacts c on c.id = o.contact_id
    where i.user_id = uid and c.company_id = cid and i.kind in ('reply', 'suspicious')
  )
$$;

create or replace function private.handle_inbound() returns trigger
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

  if new.kind not in ('reply', 'suspicious') then
    return new;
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

-- A "no" from anyone pauses new runs at that company for a while.
create table public.company_cooldowns (
  user_id uuid not null references auth.users (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  until timestamptz not null,
  said_by text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, company_id)
);
create index company_cooldowns_company_idx on public.company_cooldowns (company_id);
alter table public.company_cooldowns enable row level security;
create policy company_cooldowns_own on public.company_cooldowns
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.company_cooldowns from anon, authenticated;
grant select on public.company_cooldowns to authenticated;
grant all on public.company_cooldowns to service_role;

-- Something only the user can do: apply, take a test, look at a file.
create table public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  run_id uuid references public.runs (id) on delete cascade,
  inbound_id uuid not null unique references public.inbound_messages (id) on delete cascade,
  reason text not null check (reason in ('apply', 'assessment', 'look')),
  title text not null,
  link text check (link is null or link ~* '^https?://'),
  done_at timestamptz,
  reminded_at timestamptz,
  created_at timestamptz not null default now()
);
create index todos_user_open_idx on public.todos (user_id, created_at) where done_at is null;
create index todos_run_idx on public.todos (run_id);
alter table public.todos enable row level security;
create policy todos_own on public.todos
  for select to authenticated using (user_id = (select auth.uid()));
create policy todos_finish_own on public.todos
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.todos from anon, authenticated;
grant select on public.todos to authenticated;
grant update (done_at) on public.todos to authenticated;
grant all on public.todos to service_role;

-- A paused company refuses new runs unless the user overrides.
drop function public.create_run(uuid, uuid, public.run_trigger);

create function public.create_run(uid uuid, jid uuid, run_by public.run_trigger default 'manual', override_pause boolean default false)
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
  -- Only a person may override; Autopilot never does.
  if (run_by = 'auto' or not override_pause) and exists (
    select 1 from public.company_cooldowns c
    where c.user_id = uid and c.company_id = target.company_id and c.until > now()
  ) then
    raise exception 'company_paused';
  end if;
  if not public.consume_run(uid) then
    raise exception 'run_limit_reached';
  end if;

  insert into public.runs (user_id, job_id, trigger)
  values (uid, jid, run_by)
  returning id into new_id;

  return new_id;
end $$;

revoke execute on function public.create_run(uuid, uuid, public.run_trigger, boolean) from public, anon, authenticated;
grant execute on function public.create_run(uuid, uuid, public.run_trigger, boolean) to service_role;

-- One reminder, a day after a to-do appears.
select cron.schedule('remind-todos', '10 * * * *', $$
  with due as (
    update public.todos set reminded_at = now()
    where done_at is null and reminded_at is null and created_at < now() - interval '24 hours'
    returning user_id, title
  )
  insert into public.notifications (user_id, type, title, body, link)
  select user_id, 'needs_you', 'Still to do: ' || title, 'It’s been a day.', '/activity' from due
$$);

-- Every 5 minutes, and only while someone's Gmail is connected.
select cron.schedule('sync-inbox', '*/5 * * * *', $$
  select private.invoke_function('sync-inbox')
  from public.connected_accounts
  where provider = 'google' and status = 'active'
  limit 1
$$);

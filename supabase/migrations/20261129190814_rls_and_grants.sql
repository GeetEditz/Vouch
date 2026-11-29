-- Row Level Security on every table, plus explicit Data API grants.
-- RLS decides which rows; grants decide which operations and columns.
-- Anything with a limit or a hard rule behind it is written by the server only.

alter table public.plan_limits enable row level security;
alter table public.profiles enable row level security;
alter table public.resumes enable row level security;
alter table public.settings enable row level security;
alter table public.templates enable row level security;
alter table public.connected_accounts enable row level security;
alter table public.companies enable row level security;
alter table public.boards enable row level security;
alter table public.board_health enable row level security;
alter table public.ingest_runs enable row level security;
alter table public.blocked_companies enable row level security;
alter table public.jobs enable row level security;
alter table public.job_matches enable row level security;
alter table public.runs enable row level security;
alter table public.contacts enable row level security;
alter table public.run_contacts enable row level security;
alter table public.outreach enable row level security;
alter table public.inbound_messages enable row level security;
alter table public.auto_reply_actions enable row level security;
alter table public.suppression_list enable row level security;
alter table public.notifications enable row level security;
alter table public.usage_daily enable row level security;
alter table public.run_events enable row level security;
alter table public.ai_usage enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant usage on schema private to service_role;
grant execute on all functions in schema public to service_role;
grant execute on function private.company_has_replied(uuid, uuid) to service_role;
grant execute on function private.active_limits(uuid) to service_role;
grant execute on function public.user_today(uuid) to authenticated;
grant execute on function public.is_company_blocked(uuid, uuid) to authenticated;

---------------------------------------------------------------- shared, read-only

grant select on public.plan_limits to authenticated;
create policy plan_limits_read on public.plan_limits
  for select to authenticated using (true);

grant select on public.companies to authenticated;
create policy companies_read on public.companies
  for select to authenticated using (true);

grant select on public.jobs to authenticated;
create policy jobs_read on public.jobs
  for select to authenticated
  using (created_by is null or created_by = (select auth.uid()));

-- Only people found for your own runs, never the whole directory.
grant select on public.contacts to authenticated;
create policy contacts_read on public.contacts
  for select to authenticated
  using (exists (
    select 1 from public.run_contacts rc
    where rc.contact_id = contacts.id and rc.user_id = (select auth.uid())
  ));

---------------------------------------------------------------- own rows

grant select on public.profiles to authenticated;
-- plan, plan_expires_at and created_at are not user-writable.
grant update (full_name, headline, experience_years, timezone, talent, links, onboarded, last_active_at,
  autopilot_paused, autopilot_pause_reason)
  on public.profiles to authenticated;
create policy profiles_select on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select, insert, delete on public.resumes to authenticated;
grant update (raw_text, parsed, engine, ai_model, is_active) on public.resumes to authenticated;
create policy resumes_own on public.resumes
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.settings to authenticated;
create policy settings_own on public.settings
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.templates to authenticated;
create policy templates_own on public.templates
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The encrypted refresh token is never readable through the Data API.
grant select (id, user_id, provider, email, scopes, status, connected_at, updated_at)
  on public.connected_accounts to authenticated;
create policy connected_accounts_select on public.connected_accounts
  for select to authenticated using (user_id = (select auth.uid()));

grant select, insert, delete on public.blocked_companies to authenticated;
create policy blocked_own on public.blocked_companies
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.job_matches to authenticated;
create policy job_matches_select on public.job_matches
  for select to authenticated using (user_id = (select auth.uid()));

-- Runs are created by create_run() on the server so limits cannot be skipped.
grant select on public.runs to authenticated;
grant update (outcome) on public.runs to authenticated;
create policy runs_select on public.runs
  for select to authenticated using (user_id = (select auth.uid()));
create policy runs_update on public.runs
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.run_contacts to authenticated;
create policy run_contacts_select on public.run_contacts
  for select to authenticated using (user_id = (select auth.uid()));

-- Users may edit or cancel what has not gone out. Approving (scheduling) is a server action.
grant select on public.outreach to authenticated;
grant update (subject, body, status) on public.outreach to authenticated;
create policy outreach_select on public.outreach
  for select to authenticated using (user_id = (select auth.uid()));
create policy outreach_update on public.outreach
  for update to authenticated
  using (user_id = (select auth.uid()) and status in ('draft', 'scheduled'))
  with check (user_id = (select auth.uid()) and status in ('draft', 'scheduled', 'cancelled'));

grant select on public.inbound_messages to authenticated;
create policy inbound_select on public.inbound_messages
  for select to authenticated using (user_id = (select auth.uid()));

grant select on public.auto_reply_actions to authenticated;
grant update (draft_body, status) on public.auto_reply_actions to authenticated;
create policy auto_reply_select on public.auto_reply_actions
  for select to authenticated using (user_id = (select auth.uid()));
create policy auto_reply_update on public.auto_reply_actions
  for update to authenticated
  using (user_id = (select auth.uid()) and status in ('pending', 'needs_user'))
  with check (user_id = (select auth.uid()) and status in ('needs_user', 'skipped'));

grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_own on public.notifications
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.usage_daily to authenticated;
create policy usage_select on public.usage_daily
  for select to authenticated using (user_id = (select auth.uid()));

grant select on public.run_events to authenticated;
create policy run_events_select on public.run_events
  for select to authenticated using (user_id = (select auth.uid()));

grant select on public.ai_usage to authenticated;
create policy ai_usage_select on public.ai_usage
  for select to authenticated using (user_id = (select auth.uid()));

-- suppression_list, boards, board_health and ingest_runs: RLS on, no policies,
-- no grants. Server only.

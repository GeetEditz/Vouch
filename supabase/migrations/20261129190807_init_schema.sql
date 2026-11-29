-- Vouch: core schema. RLS, grants and functions live in the following migrations.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;

create type public.plan_id as enum ('trial', 'sprint', 'allin', 'untilyouland');
create type public.engine_kind as enum ('rules', 'llm');
create type public.template_kind as enum ('referral', 'followup');
create type public.account_provider as enum ('google', 'linkedin');
create type public.account_status as enum ('active', 'expired', 'revoked');
create type public.job_source as enum (
  'greenhouse', 'lever', 'ashby', 'recruitee', 'keka', 'zoho', 'freshteam',
  'instahyre', 'jsonld', 'freehire', 'manual'
);
create type public.board_status as enum ('pending', 'active', 'retired', 'rejected');
create type public.board_origin as enum ('seed', 'discovery', 'user', 'admin');
create type public.run_trigger as enum ('manual', 'auto');
create type public.run_status as enum (
  'queued', 'finding_people', 'finding_emails', 'drafting',
  'awaiting_approval', 'sending', 'completed', 'partial', 'failed', 'replied'
);
create type public.run_outcome as enum ('got_referral', 'not_interested');
create type public.email_status as enum ('verified', 'risky', 'invalid', 'unknown');
create type public.outreach_kind as enum ('referral', 'followup', 'auto_reply');
create type public.outreach_status as enum ('draft', 'scheduled', 'sent', 'failed', 'cancelled');
create type public.sentiment as enum ('positive', 'neutral', 'negative', 'stop');
create type public.auto_reply_status as enum ('pending', 'sent', 'needs_user', 'skipped');
create type public.notification_type as enum (
  'reply_received', 'needs_you', 'run_completed', 'run_failed', 'gmail_expired', 'daily_limit',
  'autopilot_paused', 'drafts_expiring', 'daily_digest', 'admin_alert'
);

-- Mirrors lib/plans.ts (a unit test keeps the two in step).
create table public.plan_limits (
  plan public.plan_id primary key,
  runs_per_day int not null check (runs_per_day >= 0),
  max_followups int not null check (max_followups between 0 and 2),
  autopilot boolean not null,
  daily_email_cap int not null check (daily_email_cap between 0 and 40),
  ai_actions_per_day int not null check (ai_actions_per_day >= 0)
);

insert into public.plan_limits
  (plan, runs_per_day, max_followups, autopilot, daily_email_cap, ai_actions_per_day) values
  ('trial', 4, 1, true, 15, 0),
  ('sprint', 10, 2, true, 30, 100),
  ('allin', 15, 2, true, 40, 200),
  ('untilyouland', 15, 2, true, 40, 200);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  headline text not null default '',
  experience_years numeric(4, 1) check (experience_years between 0 and 60),
  timezone text not null default 'Asia/Kolkata',
  plan public.plan_id not null default 'trial',
  plan_expires_at timestamptz,
  talent jsonb not null default '{}'::jsonb,
  links jsonb not null default '{}'::jsonb,
  onboarded boolean not null default false,
  autopilot_paused boolean not null default false,
  autopilot_pause_reason text,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_last_active_idx on public.profiles (last_active_at);

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  storage_path text not null,
  raw_text text,
  parsed jsonb not null default '{}'::jsonb,
  engine public.engine_kind not null default 'rules',
  ai_model text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  -- Files live under <user_id>/..., so a row can never point at someone else's object.
  constraint resumes_path_owned check (storage_path like user_id::text || '/%')
);
create index resumes_user_idx on public.resumes (user_id);
create unique index resumes_one_active_idx on public.resumes (user_id) where is_active;

-- Per-section defaults are applied by the zod schemas in lib/settings.ts.
create table public.settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  auto_reply jsonb not null default '{}'::jsonb,
  followup jsonb not null default '{}'::jsonb,
  autopilot jsonb not null default '{}'::jsonb,
  outreach jsonb not null default '{}'::jsonb,
  intelligence jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.template_kind not null,
  subject text not null,
  body text not null,
  attach_resume boolean not null default true,
  ai_personalise boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (user_id, kind)
);

create table public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider public.account_provider not null,
  email text,
  scopes text[] not null default '{}',
  refresh_token_encrypted text,
  status public.account_status not null default 'active',
  last_history_id text,
  -- First connection of this mailbox; drives the send warm-up.
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  domain text check (domain = lower(domain)),
  logo_url text,
  size int check (size >= 0),
  email_pattern text,
  pattern_confidence numeric(4, 3) check (pattern_confidence between 0 and 1),
  updated_at timestamptz not null default now()
);
create unique index companies_domain_idx on public.companies (domain) where domain is not null;
create index companies_name_idx on public.companies (lower(name));

-- Catalogue of public job boards. Rows are retired or rejected, never deleted.
create table public.boards (
  id uuid primary key default gen_random_uuid(),
  provider public.job_source not null,
  -- Normalised before insert: lowercase, no protocol or path.
  board text not null check (board = lower(board) and board <> ''),
  company_name text not null default '',
  company_id uuid references public.companies (id) on delete set null,
  region text not null default '',
  status public.board_status not null default 'pending',
  added_by public.board_origin not null default 'admin',
  created_at timestamptz not null default now()
);
create unique index boards_live_unique_idx on public.boards (provider, lower(board), region)
  where status in ('pending', 'active');
create index boards_company_idx on public.boards (company_id);
create index boards_crawl_idx on public.boards (provider, status);

create table public.board_health (
  provider public.job_source not null,
  board text not null,
  consecutive_failures int not null default 0 check (consecutive_failures >= 0),
  cooldown_until timestamptz,
  last_error text,
  last_success_at timestamptz,
  last_count int,
  primary key (provider, board)
);

-- One row per ingestion run; `cursor` lets a run continue across edge time limits.
create table public.ingest_runs (
  id uuid primary key default gen_random_uuid(),
  provider public.job_source not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  cursor text,
  boards_ok int not null default 0,
  boards_failed int not null default 0,
  jobs_new int not null default 0,
  jobs_updated int not null default 0,
  jobs_closed int not null default 0,
  open_jobs int not null default 0
);
create index ingest_runs_provider_idx on public.ingest_runs (provider, started_at desc);

create table public.blocked_companies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default '',
  domain text check (domain = lower(domain)),
  created_at timestamptz not null default now(),
  constraint blocked_has_identity check (name <> '' or coalesce(domain, '') <> '')
);
create unique index blocked_companies_unique_idx
  on public.blocked_companies (user_id, lower(coalesce(nullif(domain, ''), name)));

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  source public.job_source not null,
  -- Unique within a source; adapters prefix the board where ids are only board-unique.
  external_id text not null,
  board_id uuid references public.boards (id) on delete set null,
  company_id uuid not null references public.companies (id) on delete cascade,
  -- Set only for pasted jobs, which stay private to the person who pasted them.
  created_by uuid references auth.users (id) on delete cascade,
  title text not null,
  locations text[] not null default '{}',
  -- null when the listing doesn't say.
  remote boolean,
  employment_type text,
  salary_min_inr bigint check (salary_min_inr >= 0),
  salary_max_inr bigint check (salary_max_inr >= 0),
  exp_min int check (exp_min >= 0),
  exp_max int check (exp_max >= 0),
  skills text[] not null default '{}',
  description text,
  url text check (url is null or url ~* '^https?://'),
  -- Which engine read the page (pasted jobs).
  engine public.engine_kind not null default 'rules',
  ai_model text,
  posted_at timestamptz,
  apply_url text check (apply_url is null or apply_url ~* '^https?://'),
  -- normalised(company) | normalised(title) | primary city, for cross-source dedupe.
  fingerprint text,
  content_hash text,
  ingested_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  -- Soft close; jobs are never hard-deleted.
  closed_at timestamptz,
  unique (source, external_id),
  constraint jobs_exp_range check (exp_min is null or exp_max is null or exp_min <= exp_max)
);
create index jobs_company_idx on public.jobs (company_id);
create index jobs_created_by_idx on public.jobs (created_by) where created_by is not null;
create index jobs_open_posted_idx on public.jobs (posted_at desc) where closed_at is null;
create index jobs_board_idx on public.jobs (board_id, last_seen_at);
create index jobs_fingerprint_idx on public.jobs (fingerprint) where closed_at is null;
create index jobs_skills_idx on public.jobs using gin (skills);

create table public.job_matches (
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  score int not null check (score between 0 and 100),
  matched_skills text[] not null default '{}',
  reasons text,
  engine public.engine_kind not null default 'rules',
  ai_model text,
  computed_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
create index job_matches_score_idx on public.job_matches (user_id, score desc);
create index job_matches_job_idx on public.job_matches (job_id);

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  trigger public.run_trigger not null default 'manual',
  status public.run_status not null default 'queued',
  outcome public.run_outcome,
  error text,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index runs_user_created_idx on public.runs (user_id, created_at desc);
create index runs_user_status_idx on public.runs (user_id, status);
create index runs_user_updated_idx on public.runs (user_id, updated_at desc);
create index runs_job_idx on public.runs (job_id);
create index runs_queue_idx on public.runs (created_at) where status = 'queued';
-- One live run per job; a failed run may be retried.
create unique index runs_one_per_job_idx on public.runs (user_id, job_id) where status <> 'failed';

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  full_name text not null,
  title text,
  linkedin_url text check (linkedin_url is null or linkedin_url ~* '^https?://'),
  email text check (email = lower(email)),
  email_status public.email_status not null default 'unknown',
  source text not null default 'manual',
  created_at timestamptz not null default now(),
  unique (company_id, email)
);
create index contacts_email_idx on public.contacts (email);

-- People found for a run, including those we could not email.
create table public.run_contacts (
  run_id uuid not null,
  user_id uuid not null,
  contact_id uuid not null references public.contacts (id) on delete cascade,
  rank int not null default 0,
  reason text,
  primary key (run_id, contact_id),
  foreign key (run_id, user_id) references public.runs (id, user_id) on delete cascade
);
create index run_contacts_run_user_idx on public.run_contacts (run_id, user_id);
create index run_contacts_contact_idx on public.run_contacts (contact_id);
create index run_contacts_user_idx on public.run_contacts (user_id, contact_id);

create table public.outreach (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  run_id uuid,
  contact_id uuid references public.contacts (id) on delete restrict,
  to_email text not null default '' check (to_email = lower(to_email)),
  kind public.outreach_kind not null,
  subject text not null,
  body text not null,
  status public.outreach_status not null default 'draft',
  scheduled_for timestamptz,
  sent_at timestamptz,
  gmail_message_id text,
  gmail_thread_id text,
  followup_index int not null default 0 check (followup_index between 0 and 2),
  error text,
  engine public.engine_kind not null default 'rules',
  ai_model text,
  bounced_at timestamptz,
  -- Set when the 24 h "draft about to expire" reminder has gone out.
  reminded_at timestamptz,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (run_id, user_id) references public.runs (id, user_id) on delete cascade,
  constraint outreach_has_target check (kind = 'auto_reply' or (run_id is not null and contact_id is not null)),
  constraint outreach_recipient check (to_email <> ''),
  constraint outreach_followup_numbered check ((kind = 'followup') = (followup_index > 0)),
  constraint outreach_scheduled_time check (status <> 'scheduled' or scheduled_for is not null)
);
create index outreach_user_status_idx on public.outreach (user_id, status);
create index outreach_run_idx on public.outreach (run_id, user_id);
create index outreach_contact_idx on public.outreach (contact_id);
create index outreach_thread_idx on public.outreach (user_id, gmail_thread_id);
create index outreach_to_email_idx on public.outreach (to_email);
create index outreach_recent_sends_idx on public.outreach (user_id, sent_at desc) where sent_at is not null;
create index outreach_due_idx on public.outreach (scheduled_for) where status = 'scheduled';
-- Hard rule: one referral per contact (and per address) per user, ever.
create unique index outreach_one_referral_per_contact_idx
  on public.outreach (user_id, contact_id) where kind = 'referral' and status <> 'cancelled';
create unique index outreach_one_referral_per_email_idx
  on public.outreach (user_id, to_email) where kind = 'referral' and status <> 'cancelled';
create unique index outreach_one_followup_per_index_idx
  on public.outreach (user_id, contact_id, followup_index) where kind = 'followup' and status <> 'cancelled';

create table public.inbound_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  gmail_thread_id text not null,
  gmail_message_id text not null unique,
  from_email text not null check (from_email = lower(from_email)),
  received_at timestamptz not null,
  snippet text,
  body text,
  classification jsonb not null default '{}'::jsonb,
  sentiment public.sentiment not null default 'neutral',
  unique (id, user_id)
);
create index inbound_user_received_idx on public.inbound_messages (user_id, received_at desc);
create index inbound_thread_idx on public.inbound_messages (user_id, gmail_thread_id);
create index inbound_purge_idx on public.inbound_messages (received_at) where body is not null;

create table public.auto_reply_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  inbound_id uuid not null,
  categories text[] not null default '{}',
  draft_body text,
  confidence numeric(4, 3) check (confidence between 0 and 1),
  status public.auto_reply_status not null default 'pending',
  engine public.engine_kind not null default 'rules',
  ai_model text,
  send_after timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (inbound_id, user_id) references public.inbound_messages (id, user_id) on delete cascade,
  unique (inbound_id)
);
create index auto_reply_inbound_user_idx on public.auto_reply_actions (inbound_id, user_id);
create index auto_reply_user_status_idx on public.auto_reply_actions (user_id, status);
create index auto_reply_due_idx on public.auto_reply_actions (send_after) where status = 'pending';

-- Global: an address here is never emailed again, by anyone.
create table public.suppression_list (
  email text primary key check (email = lower(email)),
  reason text not null,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type public.notification_type not null,
  title text not null,
  body text,
  link text check (link is null or (link like '/%' and link not like '//%')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  runs_used int not null default 0 check (runs_used >= 0),
  -- Hard maximum, whatever the user's own cap says.
  emails_sent int not null default 0 check (emails_sent between 0 and 40),
  primary key (user_id, day)
);

-- Everything the agent does on a run, shown on the Activity timeline.
create table public.run_events (
  id bigint generated always as identity primary key,
  run_id uuid not null,
  user_id uuid not null,
  type text not null,
  message text not null,
  created_at timestamptz not null default now(),
  foreign key (run_id, user_id) references public.runs (id, user_id) on delete cascade
);
create index run_events_run_idx on public.run_events (run_id, user_id, created_at);

create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  feature text not null,
  calls int not null default 0 check (calls >= 0),
  input_tokens bigint not null default 0 check (input_tokens >= 0),
  output_tokens bigint not null default 0 check (output_tokens >= 0),
  primary key (user_id, day, feature)
);
create index ai_usage_day_idx on public.ai_usage (day);

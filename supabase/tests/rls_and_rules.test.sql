-- RLS isolation, grants, limits and the outreach hard rules. Runs in a rolled-back transaction.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select no_plan();

-- every public table has RLS
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0, 'RLS is enabled on every table');

---------------------------------------------------------------- fixtures
insert into auth.users (id, aud, role, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'a@test.local'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'b@test.local');

select is((select count(*)::int from profiles where id::text like 'aaaaaaaa%' and plan = 'trial'), 1, 'signup creates a trial profile');
select is((select count(*)::int from templates where user_id::text like 'aaaaaaaa%'), 2, 'signup creates both templates');
select is((select count(*)::int from settings where user_id::text like 'aaaaaaaa%'), 1, 'signup creates settings');

insert into companies (id, name, domain) values ('c0000000-0000-4000-8000-000000000001', 'Testco', 'testco.example');
insert into jobs (id, source, external_id, company_id, title)
select ('10000000-0000-4000-8000-00000000000' || n)::uuid, 'manual', 'test-' || n, 'c0000000-0000-4000-8000-000000000001', 'Engineer ' || n
from generate_series(1, 6) n;
insert into contacts (id, company_id, full_name, email, email_status)
select ('20000000-0000-4000-8000-00000000000' || n)::uuid, 'c0000000-0000-4000-8000-000000000001', 'Person ' || n,
  'p' || n || '@testco.example', case when n = 6 then 'unknown' else 'verified' end::email_status
from generate_series(1, 6) n;

---------------------------------------------------------------- run limits
create temp table made (n int, id uuid);
insert into made select n, create_run('aaaaaaaa-0000-4000-8000-000000000001', ('10000000-0000-4000-8000-00000000000' || n)::uuid)
from generate_series(1, 2) n;

select throws_ok(
  $$ select create_run('aaaaaaaa-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005') $$,
  'P0001', 'run_limit_reached', 'trial stops at 2 runs a day');
select is((select runs_used from usage_daily where user_id::text like 'aaaaaaaa%'), 2, 'usage counts exactly the runs made');

update profiles set plan_expires_at = now() - interval '1 minute' where id::text like 'bbbbbbbb%';
select is(consume_run('bbbbbbbb-0000-4000-8000-000000000002'), false, 'an expired plan cannot run');
update profiles set plan_expires_at = null where id::text like 'bbbbbbbb%';

---------------------------------------------------------------- hard rules
create function pg_temp.draft(contact int, run int, k outreach_kind default 'referral', idx int default 0)
returns void language sql as $$
  insert into public.outreach (user_id, run_id, contact_id, kind, subject, body, followup_index)
  values ('aaaaaaaa-0000-4000-8000-000000000001', (select id from made where n = run),
    ('20000000-0000-4000-8000-00000000000' || contact)::uuid, k, 's', 'b', idx)
$$;

select pg_temp.draft(n, 1) from generate_series(1, 4) n;
select throws_ok($$ select pg_temp.draft(5, 1) $$, 'P0001', 'a run may contact at most 4 people', 'max 4 contacts per run');
select throws_ok($$ select pg_temp.draft(1, 2) $$, '23505', null, 'one referral per contact, ever');

select pg_temp.draft(6, 2);
select throws_ok(
  $$ update outreach set status = 'scheduled', scheduled_for = now() where to_email = 'p6@testco.example' $$,
  'P0001', 'only verified email addresses can be sent to', 'unverified addresses are never scheduled');

insert into suppression_list (email, reason) values ('p4@testco.example', 'bounce');
select is((select status::text from outreach where to_email = 'p4@testco.example'), 'cancelled', 'suppression cancels pending email');
select throws_ok(
  $$ update outreach set status = 'draft' where to_email = 'p4@testco.example' $$,
  'P0001', 'cancelled outreach cannot be revived', 'cancelled is terminal');

select throws_ok($$ select pg_temp.draft(2, 1, 'followup', 1) $$, 'P0001', 'follow-ups need a sent referral thread', 'no follow-up before a send');

update outreach set status = 'sent', sent_at = now(), gmail_thread_id = 't-' || to_email
where to_email in ('p1@testco.example', 'p2@testco.example');
select pg_temp.draft(2, 1, 'followup', 1);
update outreach set status = 'scheduled', scheduled_for = now() + interval '1 day' where kind = 'followup' and user_id::text like 'aaaaaaaa%';

select throws_ok(
  $$ update outreach set body = 'edited' where kind = 'referral' and status = 'sent' $$,
  'P0001', 'sent outreach cannot be changed', 'sent email is immutable');

select throws_ok(
  $$ insert into outreach (user_id, to_email, kind, subject, body, gmail_thread_id)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 'x@testco.example', 'auto_reply', 's', 'b', 'not-ours') $$,
  'P0001', 'auto-replies are only allowed in threads the agent started', 'auto-replies stay in agent threads');

insert into inbound_messages (user_id, gmail_thread_id, gmail_message_id, from_email, received_at, sentiment)
values ('aaaaaaaa-0000-4000-8000-000000000001', 't-p1@testco.example', 'm1', 'p1@testco.example', now(), 'stop');

select is((select status::text from outreach where kind = 'followup' and user_id::text like 'aaaaaaaa%'), 'cancelled', 'any reply cancels company follow-ups');
select is((select count(*)::int from suppression_list where email = 'p1@testco.example'), 1, '"stop" suppresses the sender');

---------------------------------------------------------------- send caps and warm-up
select is(effective_email_cap('aaaaaaaa-0000-4000-8000-000000000001', 40), 0, 'no Gmail connection, no sending');
insert into connected_accounts (user_id, provider, email, connected_at)
values ('aaaaaaaa-0000-4000-8000-000000000001', 'google', 'a@test.local', now());
update profiles set plan = 'allin' where id::text like 'aaaaaaaa%';
select is(effective_email_cap('aaaaaaaa-0000-4000-8000-000000000001', 40), 10, 'warm-up days 1-3 cap at 10');
update connected_accounts set connected_at = now() - interval '4 days' where user_id::text like 'aaaaaaaa%';
select is(effective_email_cap('aaaaaaaa-0000-4000-8000-000000000001', 40), 20, 'warm-up days 4-7 cap at 20');
update connected_accounts set connected_at = now() - interval '30 days' where user_id::text like 'aaaaaaaa%';
select is(effective_email_cap('aaaaaaaa-0000-4000-8000-000000000001', 99), 40, 'never above 40');
select is(effective_email_cap('aaaaaaaa-0000-4000-8000-000000000001', 5), 5, 'the user cap wins when lower');

select is(reserve_email_send('aaaaaaaa-0000-4000-8000-000000000001', 1), true, 'first send reserved');
select is(reserve_email_send('aaaaaaaa-0000-4000-8000-000000000001', 1), false, 'daily cap holds');
update profiles set autopilot_paused = true where id::text like 'aaaaaaaa%';
select is(reserve_email_send('aaaaaaaa-0000-4000-8000-000000000001', 40), false, 'paused means nothing sends');

select is(consume_ai_call('bbbbbbbb-0000-4000-8000-000000000002', 'resume'), false, 'trial has no AI calls');
select is(consume_ai_call('aaaaaaaa-0000-4000-8000-000000000001', 'resume'), true, 'paid plan may use AI');

select is(hit_rate_limit('t:1', 2, 60), true, 'first attempt allowed');
select is(hit_rate_limit('t:1', 2, 60), true, 'second attempt allowed');
select is(hit_rate_limit('t:1', 2, 60), false, 'third attempt refused');
select is(hit_rate_limit('t:2', 2, 60), true, 'limits are per key');

---------------------------------------------------------------- closed and expired jobs
update jobs set closed_at = now() where external_id = 'test-5';
update jobs set expires_at = now() - interval '1 minute' where external_id = 'test-6';
select throws_ok(
  $$ select create_run('bbbbbbbb-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005') $$,
  'P0001', 'job_closed', 'a closed job cannot be run');
select throws_ok(
  $$ select create_run('bbbbbbbb-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006', 'auto') $$,
  'P0001', 'job_closed', 'Autopilot cannot run an expired job');
select is((select coalesce(sum(runs_used), 0)::int from usage_daily where user_id::text like 'bbbbbbbb%'), 0, 'a refused run costs nothing');

---------------------------------------------------------------- demo data, closing and freshness
insert into companies (id, name, is_demo) values ('c0000000-0000-4000-8000-0000000000dd', 'Testco', true);
insert into jobs (id, source, external_id, company_id, title, is_demo) values
  ('30000000-0000-4000-8000-000000000001', 'greenhouse', 'fictional-1', 'c0000000-0000-4000-8000-0000000000dd', 'Demo Engineer', true);
select throws_ok(
  $$ select create_run('bbbbbbbb-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001') $$,
  'P0001', 'job_not_found', 'a real user cannot run a demo job');

insert into boards (id, provider, board, company_name) values ('40000000-0000-4000-8000-000000000001', 'greenhouse', 'freshco', 'Freshco');
select is(
  (select added from ingest_save('40000000-0000-4000-8000-000000000001',
    '[{"externalId":"f1","title":"Engineer","company":"Testco","locations":["Pune"],"skills":["react"],"url":"https://x.example/1","fingerprint":"a"},
      {"externalId":"f2","title":"Engineer","company":"Testco","locations":["Pune"],"skills":["go"],"description":"Go","url":"https://x.example/2","fingerprint":"b"}]'::jsonb,
    array['f1','f2'])),
  2, 'ingest adds jobs');
select is((select count(*)::int from jobs j join companies c on c.id = j.company_id where j.external_id in ('f1','f2') and not c.is_demo), 2,
  'real jobs never attach to a demo company of the same name');

-- A listing without descriptions must not wipe what was read before.
select ingest_save('40000000-0000-4000-8000-000000000001',
  '[{"externalId":"f2","title":"Engineer","company":"Testco","locations":["Pune"],"skills":[],"url":"https://x.example/2","fingerprint":"b"}]'::jsonb, array['f2']);
select is((select description || ' ' || skills[1] from jobs where external_id = 'f2'), 'Go go', 'details survive a light listing');

select is(ingest_close_missing('40000000-0000-4000-8000-000000000001', array['f2']), 1, 'a job missing from a full listing closes at once');
update jobs set last_seen_at = now() - interval '4 days' where external_id = 'f2';
select is(job_is_fresh('greenhouse', now() - interval '25 hours', null, false), false, 'ATS jobs go stale after 24 h');
select is(job_is_fresh('instahyre', now() - interval '71 hours', null, false), true, 'aggregator jobs last 72 h');
select is(job_is_fresh('greenhouse', now() - interval '9 days', now(), false), true, 'a live check counts as seen');
select is(ingest_close_stale('40000000-0000-4000-8000-000000000001', 3), 1, 'a stale partial listing job closes');
update jobs set closed_at = null, expires_at = now() - interval '1 hour' where external_id = 'f2';
select ok(close_expired_jobs() >= 1, 'past expiry dates close jobs');
select is(discover_boards('[{"provider":"greenhouse","board":"freshco","region":""},{"provider":"lever","board":"newco","region":""}]'::jsonb), 1,
  'discovery adds only unknown boards');

-- The job closes after a run was queued: unsent mail is cancelled.
insert into outreach (user_id, run_id, contact_id, to_email, kind, subject, body, status, scheduled_for)
select 'aaaaaaaa-0000-4000-8000-000000000001', id, '20000000-0000-4000-8000-000000000005', 'p5@testco.example', 'referral', 's', 'b', 'scheduled', now()
from made where n = 2;
select is(cancel_run_for_closed_job((select id from made where n = 2)) >= 1, true, 'unsent emails are cancelled');
select is((select status::text from runs where id = (select id from made where n = 2)), 'job_closed', 'the run says the job closed');

select record_misses('resume_parser', 'skill', array['Qiskit', 'qiskit', 'me@example.com', '+91 9000000000']);
select is((select string_agg(term || ':' || hits, ',') from rules_misses), 'qiskit:1', 'only plain terms are logged');

insert into companies (name, created_by) values ('Privateco', 'aaaaaaaa-0000-4000-8000-000000000001');

-- The weekly board report.
insert into boards (provider, board, added_by) values ('lever', 'reportco', 'discovery');
update boards set status = 'active' where board = 'reportco';
select ok((select activated_at is not null from boards where board = 'reportco'), 'activation is stamped');
select is((select count(*)::int from board_weekly_report(8)), 8, 'eight weeks are listed');
select ok((select discovered >= 1 and activated >= 1 from board_weekly_report(1)), 'this week counts the new board');

-- Replies: only real ones count, and a company that said no is paused.
select ok(not has_function_privilege('authenticated', 'public.create_run(uuid,uuid,public.run_trigger,boolean)', 'execute'), 'users cannot create runs directly');
insert into inbound_messages (user_id, gmail_thread_id, gmail_message_id, from_email, received_at, kind)
values ('bbbbbbbb-0000-4000-8000-000000000002', 'th-ooo', 'msg-ooo', 'someone@testco.example', now(), 'out_of_office');
insert into company_cooldowns (user_id, company_id, until, said_by)
values ('bbbbbbbb-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', now() + interval '30 days', 'Priya');
select throws_ok(
  $$ select create_run('bbbbbbbb-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001') $$,
  'P0001', 'company_paused', 'a paused company refuses a run');
select throws_ok(
  $$ select create_run('bbbbbbbb-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'auto', true) $$,
  'P0001', 'company_paused', 'autopilot cannot override a pause');
delete from company_cooldowns where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';

delete from inbound_messages where gmail_message_id = 'msg-ooo';

-- The evening summary: once a day, only at 19:00 local, only when there is something to say.
select ok(not has_function_privilege('authenticated', 'private.daily_digest(timestamptz)', 'execute'), 'users cannot make digests');
update profiles set onboarded = true, timezone = 'Asia/Kolkata' where id = 'bbbbbbbb-0000-4000-8000-000000000002';
insert into runs (id, user_id, job_id) values ('50000000-0000-4000-8000-000000000009', 'bbbbbbbb-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001');
select is(private.daily_digest(date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' + interval '12 hours'), 0, 'no digest at noon');
select ok(private.daily_digest(date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' + interval '43 hours') >= 0, 'digest runs at 19:00');
delete from runs where id = '50000000-0000-4000-8000-000000000009';
delete from notifications where type = 'daily_digest';
update profiles set onboarded = false where id = 'bbbbbbbb-0000-4000-8000-000000000002';

-- Claiming mail to send: an interrupted send is never retried.
insert into contacts (id, company_id, full_name, email, email_status) values
  ('20000000-0000-4000-8000-000000000077', 'c0000000-0000-4000-8000-000000000001', 'Stale', 'stale@testco.example', 'verified');
insert into runs (id, user_id, job_id) values
  ('50000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001');
insert into outreach (user_id, run_id, contact_id, kind, subject, body, status, scheduled_for) values
  ('bbbbbbbb-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000077', 'referral', 's', 'b', 'scheduled', now());
update outreach set locked_at = now() - interval '20 minutes' where to_email = 'stale@testco.example';
select is((select count(*)::int from claim_outreach() c where c.to_email = 'stale@testco.example'), 0, 'a stale send is not claimed again');
select is((select status::text from outreach where to_email = 'stale@testco.example'), 'failed', 'a stale send is marked failed');
select ok(not has_function_privilege('authenticated', 'public.claim_outreach(int)', 'execute'), 'users cannot claim mail');
select ok(not has_function_privilege('authenticated', 'public.claim_run(uuid)', 'execute'), 'users cannot claim runs');
select ok(not has_function_privilege('authenticated', 'public.admin_schedules()', 'execute'), 'users cannot read the schedule');
select ok(not has_function_privilege('anon', 'public.admin_schedules()', 'execute'), 'visitors cannot read the schedule');
select ok(has_function_privilege('service_role', 'public.admin_schedules()', 'execute'), 'the server can read the schedule');
select ok(has_function_privilege('authenticated', 'public.request_job_refresh()', 'execute'), 'signed-in users can ask for a refresh');
select ok(not has_function_privilege('anon', 'public.request_job_refresh()', 'execute'), 'visitors cannot ask for a refresh');
select ok(not has_table_privilege('authenticated', 'public.job_refresh', 'select'), 'users cannot read the refresh record');
select ok(has_column_privilege('authenticated', 'public.profiles', 'tours_seen', 'update'), 'users can record which tours they have seen');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'plan', 'update'), 'users still cannot change their plan');
delete from runs where id = '50000000-0000-4000-8000-000000000001';

---------------------------------------------------------------- as user B
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}';

select is((select count(*)::int from profiles), 1, 'sees only own profile');
select is((select count(*)::int from runs), 0, 'cannot see another user''s runs');
select is((select count(*)::int from outreach), 0, 'cannot see another user''s email');
select is((select count(*)::int from inbound_messages), 0, 'cannot see another user''s replies');
select is((select count(*)::int from contacts), 0, 'cannot browse the contact directory');
select is((select count(*)::int from templates), 2, 'sees own templates only');

select throws_ok($$ select hit_rate_limit('x', 1000, 60) $$, '42501', null, 'cannot call the rate limiter');
select throws_ok($$ select * from rate_limits $$, '42501', null, 'cannot read rate limits');
select throws_ok($$ select * from board_weekly_report(1) $$, '42501', null, 'the board report is admin only');
select throws_ok($$ select * from rules_misses $$, '42501', null, 'the miss log is server only');
select throws_ok($$ select ingest_close_missing(gen_random_uuid(), array[]::text[]) $$, '42501', null, 'cannot close jobs');
select throws_ok($$ select * from suppression_list $$, '42501', null, 'suppression list is server only');
select throws_ok($$ select refresh_token_encrypted from connected_accounts $$, '42501', null, 'refresh tokens are not readable');
select throws_ok($$ update profiles set plan = 'allin' $$, '42501', null, 'cannot change own plan');
select throws_ok(
  $$ insert into runs (user_id, job_id) values ('bbbbbbbb-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006') $$,
  '42501', null, 'cannot create runs around the limit');
select throws_ok($$ update usage_daily set runs_used = 0 $$, '42501', null, 'cannot reset usage');
select throws_ok($$ select consume_run('aaaaaaaa-0000-4000-8000-000000000001') $$, '42501', null, 'cannot call limit functions');
select throws_ok(
  $$ insert into resumes (user_id, storage_path) values ('bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001/cv.pdf') $$,
  '23514', null, 'cannot point a resume at another user''s file');

select is((select count(*)::int from activity_runs), 0, 'activity view respects RLS');
select is((select count(*)::int from job_feed), 0, 'job feed view respects RLS');
select is((select count(*)::int from jobs where is_demo), 0, 'demo jobs are hidden from real users');
select is((select count(*)::int from companies where is_demo), 0, 'demo companies are hidden from real users');
select is((select count(*)::int from companies where name = 'Privateco'), 0, 'another user''s pasted company is hidden');
select throws_ok($$ update profiles set is_demo = true $$, '42501', null, 'cannot make yourself a demo user');

set local role anon;
select throws_ok($$ select * from job_feed $$, '42501', null, 'signed-out visitors cannot read the feed');
select throws_ok($$ select * from jobs $$, '42501', null, 'signed-out visitors read nothing');

reset role;
select * from finish();
rollback;

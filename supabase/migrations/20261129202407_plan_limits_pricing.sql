-- Daily run limits from the pricing decision: Trial 2, paid plans 8.
-- Mirrors lib/plans.ts (a unit test compares the two).
insert into public.plan_limits (plan, runs_per_day, max_followups, autopilot, daily_email_cap, ai_actions_per_day) values
  ('trial', 2, 1, true, 15, 0),
  ('sprint', 8, 2, true, 30, 100),
  ('allin', 8, 2, true, 40, 200),
  ('untilyouland', 8, 2, true, 40, 200)
on conflict (plan) do update set
  runs_per_day = excluded.runs_per_day,
  max_followups = excluded.max_followups,
  autopilot = excluded.autopilot,
  daily_email_cap = excluded.daily_email_cap,
  ai_actions_per_day = excluded.ai_actions_per_day;

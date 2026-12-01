# Analytics

PostHog. Off entirely when `NEXT_PUBLIC_POSTHOG_KEY` is empty.

## Privacy

- Every event, in the browser, server and workers, passes through `lib/analytics/sanitize.ts`: private property names are dropped; anything shaped like an email or phone number is blanked; URLs lose their query strings.
- Autocapture records that something was clicked, never its text or attributes.
- Session replay: only after the visitor accepts; **all** text and inputs masked; no network bodies or headers; never on `/admin`.
- Before a choice is made nothing is stored on the device. Do Not Track is respected. The switch is on `/privacy` and in Profile.
- People are identified by account id, never by email.

## Events

Names and properties are typed in `lib/analytics/events.ts`. Every event also carries `environment`, `app_version` and, in the browser after sign-in, `plan`.

### Defined but not yet emitted

| Event | Why |
| --- | --- |
| `linkedin_profile_imported` | Import isn't built |
| `followup_scheduled`, `followups_cancelled` | Follow-ups aren't built |
| `plan_selected`, `checkout_started`, `plan_purchased`, `plan_expired`, `plan_feature_locked_clicked` | Billing isn't built |
| `resume_parse_corrected` | Not wired up yet |

`email_lookup` reports `api` or `pattern`; there is no lookup cache, job-post or LinkedIn CSV source yet. Server-side events don't carry `plan`.

## Setup

1. Website (Vercel): `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, then redeploy.
2. Workers (Supabase function secrets): `POSTHOG_KEY`, `POSTHOG_HOST`, `APP_ENV`, then redeploy the functions.
3. Dashboards: set `POSTHOG_PERSONAL_API_KEY` and `POSTHOG_PROJECT_ID`, then `pnpm analytics:setup`.

## Dashboards

Created by `scripts/posthog/setup-dashboards.ts`. Created in the production project on 2026-12-01; check each chart once there is data.

Before the notice is accepted nothing is stored in the browser, so each anonymous page load counts as a new visitor. Count signups or signed-in people, not raw visitors.

### Vouch — Overview

Who uses Vouch and what the agent does each day.

| Insight | How to read it |
| --- | --- |
| Active users (day, week, month) | Signed-in people with any event. Anonymous visitors are left out. |
| New signups per day | signed_up |
| Active Autopilot users | People on Autopilot who did something that day. |
| Runs per day, manual and automatic | run_started by trigger. |
| Emails sent per day | email_sent |
| Replies per day | reply_received |

### Vouch — Activation funnel

From signing up to a first reply, within seven days.

| Insight | How to read it |
| --- | --- |
| Activation funnel | Where new people drop off. |
| Time to activate | How long the same steps take. |

### Vouch — Agent health

Whether runs succeed and what they cost.

| Insight | How to read it |
| --- | --- |
| Run outcomes | Completed against failed. |
| People found per run | run_completed by people_found. |
| Verified emails per run | run_completed by verified_emails. |
| Failed runs by stage | run_failed by stage. |
| Bounce rate | email_bounced over email_sent. |
| Needs you per day | needs_you_created by reason. |
| Email lookups by method | Paid lookups and their cost driver. |
| Email lookups by result | How often a lookup yields a verified address. |

### Vouch — Outcomes

Replies and referrals.

| Insight | How to read it |
| --- | --- |
| Reply rate | reply_received over email_sent. |
| Positive reply rate | Positive replies over email_sent. |
| Referrals confirmed per week | referral_confirmed |
| Replies by category | What people ask about. |

### Vouch — Retention

Whether people come back.

| Insight | How to read it |
| --- | --- |
| Weekly retention | Of people who signed up, how many start runs in later weeks. |
| Stickiness (DAU over MAU) | How many monthly users come on a given day. |

### Vouch — Monetisation

Placeholder until billing exists.

| Insight | How to read it |
| --- | --- |
| Upgrade funnel | Viewing plans to buying one. |
| People by plan | Active people split by plan. |

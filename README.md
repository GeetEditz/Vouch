# Vouch

[![CI](https://github.com/GeetEditz/Vouch/actions/workflows/ci.yml/badge.svg)](https://github.com/GeetEditz/Vouch/actions/workflows/ci.yml)

Get referred, not ignored. Vouch finds jobs that match your resume, finds people who work there, and drafts a referral request to each, sent from your own Gmail once you approve it.

**Status: pre-release.** Working: resume reading, job collection and matching, finding people and verified work emails, drafting, approving, connecting Gmail, analytics. Sending is on in production: approved emails go out from the user's Gmail. AI wording for referral emails is optional (paid plans; set `AI_ENABLED=true`, `OPENROUTER_API_KEY` and `AI_MODEL`); everything else is rules. Not built: billing, LinkedIn import.

Vouch cannot read your mail. It asks Google only for permission to send; you record replies yourself, and every follow-up waits for your approval.

## Run it locally

You need Node 22, pnpm 10 and Docker Desktop (running).

```bash
pnpm install
pnpm db:start                 # local Supabase; applies migrations and seed
node scripts/setup-env.mjs    # writes .env.local from the running stack
pnpm dev                      # http://localhost:3000
```

Sign in with **"Sign in as the demo user"**, or request a magic link for any address and open it from the local inbox at http://127.0.0.1:54324. No external API keys are needed: set `ALLOW_MOCK_PROVIDERS=true` for stand-in people whose addresses can't receive mail.

All demo companies and people are fictional and use `.example` domains.

## Checks

```bash
pnpm check       # typecheck, lint, unit tests, build, browser tests; run before every commit
pnpm db:test     # row security, limits and outreach rules (needs the local stack)
```

First time only: `pnpm exec playwright install chromium`. Browser tests need port 3000 free and refuse to run against anything but the local stack. After changing a migration: `pnpm db:reset && pnpm db:types`.

## Deploy checklist

Pushing to `main` publishes the website. The database and workers are updated by hand.

### 1. Supabase

1. Create a project; `pnpm exec supabase login`, then `pnpm exec supabase link`.
2. `pnpm exec supabase db push` (never run the seed on a real project).
3. Authentication → URL configuration: Site URL = your address; allow `https://your-domain/auth/callback`.
4. Authentication → Emails: use `supabase/templates/magic_link.html` for **Magic Link** and **Confirm signup**. On the free plan this needs your own SMTP, which also lifts the limit of about two sign-in emails an hour.

### 2. Google Cloud

1. Enable the **Gmail API**.
2. Google Auth Platform → Data access: `https://www.googleapis.com/auth/gmail.send` only.
3. One **Web** client with both redirect URIs:
   - `https://<project-ref>.supabase.co/auth/v1/callback` (sign-in)
   - `https://your-domain/api/gmail/callback` (sending)
4. Supabase → Authentication → Providers → Google: paste the client ID and secret.
5. Branding: home page, `/privacy` and `/terms`. Publishing to everyone without a warning screen needs Google's verification, on a domain you own.

### 3. Website (Vercel)

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Your address |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | From Supabase |
| `GOOGLE_AUTH_ENABLED` | `true` to show "Continue with Google" |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY` | Connecting Gmail |
| `SERPAPI_API_KEY` or `SEARCHAPI_API_KEY`, and `HUNTER_API_KEY` | Finding people; without them runs are refused |
| `ADMIN_EMAILS`, `NEXT_PUBLIC_SUPPORT_EMAIL` | Admin pages; contact shown publicly |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` | Optional analytics (see `docs/analytics.md`) |

Never put the database password or the Supabase access token here.

### 4. Workers

```bash
pnpm exec supabase functions deploy ingest compute-matches process-run autopilot-plan send-scheduled
```

Function secrets: `CRON_SECRET`, `APP_URL`, the search and Hunter keys, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY` (the same value as on the website), and optionally `POSTHOG_KEY`, `POSTHOG_HOST`.

The schedules do nothing until two Vault secrets exist:

```sql
select vault.create_secret('https://<project>.supabase.co', 'project_url');
select vault.create_secret('<same value as CRON_SECRET>', 'cron_secret');
```

### 5. Turning sending on

Emails leave only when the function secret `SENDING_ENABLED` is exactly `true`. Before setting it:

1. Redeploy `send-scheduled`.
2. Look at what is queued: `select status, count(*) from outreach group by status;`. Everything already approved will go out.
3. Test with a referral to your own address and check it arrives with the resume.

Sends then respect your hours and days, wait a few minutes between emails, warm up a new Gmail account (10, then 20 a day) and never exceed your plan's cap. Sending pauses by itself if Gmail refuses, or if more than 5% of recent emails are marked bounced.

## Layout

```
app/                  routes: (auth), (app), landing, onboarding, admin
components/           app shell, analytics, marketing, shadcn/ui
lib/                  rules engines, analytics, jobs, settings
supabase/             migrations, database tests, edge functions
docs/SPEC-CHANGES.md  requirements added after the first brief
DECISIONS.md          choices made along the way
```

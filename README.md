# Vouch

[![CI](https://github.com/GeetEditz/Vouch/actions/workflows/ci.yml/badge.svg)](https://github.com/GeetEditz/Vouch/actions/workflows/ci.yml)

Get referred, not ignored. Vouch finds jobs that match your resume, finds people who work there, and asks them for a referral from your own Gmail.

**Status: Phase 3 (resume and jobs).** Job ingestion from public boards, rules-based resume reading and matching, onboarding and pasted job links work. Agent runs, finding people, Gmail sending, replies and Autopilot are not built yet, so nothing is ever emailed.

Vouch is designed to work fully without AI. AI-assisted mode is optional and arrives with the engines.

## Run it locally

You need Node 22, pnpm 10 and Docker Desktop (running).

```bash
pnpm install
pnpm db:start                 # local Supabase; applies migrations and seed
node scripts/setup-env.mjs    # writes .env.local from the running stack
pnpm dev                      # http://localhost:3000
```

Sign in with **"Sign in as the demo user"**, or request a magic link for any address and open it from the local inbox at http://127.0.0.1:54324. No external API keys are needed.

All demo companies and people are fictional and use `.example` domains.

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm test        # unit tests
pnpm db:test     # RLS, limits and outreach hard rules (needs the local stack)
pnpm build
pnpm test:e2e    # Playwright smoke test; needs the build, the local stack and port 3000 free
pnpm check       # all of the above; run before every commit
```

First time only: `pnpm exec playwright install chromium`.

After changing a migration: `pnpm db:reset && pnpm db:types`.

## Set up a hosted project

### 1. Supabase

1. Create a project, then `pnpm exec supabase login` and `pnpm exec supabase link`.
2. `pnpm exec supabase db push --remote` (do not run the seed against production).
3. Authentication → URL configuration: set the Site URL to your domain and allow `https://your-domain/auth/callback`.
4. Authentication → Email templates: in both **Magic Link** and **Confirm signup**, use the link from `supabase/templates/magic_link.html`.

### 2. Google sign-in

1. In Google Cloud, create a project and configure the OAuth consent screen. Keep it in **Testing** and add your test users.
2. Create an OAuth client (Web). Redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Enable the Google provider in Supabase with that client ID and secret.
4. Set `GOOGLE_AUTH_ENABLED=true` in the app's environment.

Gmail API setup, background workers, schedules and secrets will be documented with the phases that add them.

### 3. Vercel

Import the repository and set these variables (see `.env.example`): `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SUPPORT_EMAIL`, `GOOGLE_AUTH_ENABLED`. Leave `ENABLE_DEMO_LOGIN` unset. Schedules run from Supabase `pg_cron`, not Vercel Cron. Set `ADMIN_EMAILS` to open the `/admin` pages.

For scheduled ingestion, deploy the functions (`supabase functions deploy ingest compute-matches`), set their secrets `CRON_SECRET` and `APP_URL`, and add two Vault secrets in the database so `pg_cron` can call them:

```sql
select vault.create_secret('https://<project>.supabase.co', 'project_url');
select vault.create_secret('<same value as CRON_SECRET>', 'cron_secret');
```

Until both exist the schedules do nothing.

## Layout

```
app/                  routes: (auth), (app), landing, onboarding
components/app        header, dock, palette, notifications
components/ui         shadcn/ui and the floating dock
lib/                  Supabase clients, plans, settings, routing
supabase/             migrations, seed, database tests
docs/SPEC-CHANGES.md  requirements added after the first brief
DECISIONS.md          choices made along the way
```

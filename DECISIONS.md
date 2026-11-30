# Decisions

Newest requests win over the master brief. The spec changes are in `docs/SPEC-CHANGES.md`.

## Design

- **Not the brief's layout.** The brief's sidebar, runs bar, paste-link hero, job cards and stats strip closely matched an existing product (Happpy Agent). On request, the UI is now: a slim header, a floating dock for navigation (bottom bar on phones), and a "Today" page built around the agent log, a "Needs you" box, a totals ledger and matched jobs as rows. Features are unchanged. This overrides sections 3 and 4.1.
- The run meter is one tick per run, not four segments.
- Components from other libraries are listed in `THIRD_PARTY_NOTICES.md`. Each is restyled to DESIGN.md and has a real job. Not used: Bencho (its blocks fit pages that are not built yet: tag input, onboarding stepper) and Canvas UI (most effects need Chrome’s html-in-canvas API and are decorative). Skiper Pro items are paid and were not touched. The atomix/ui hold button was replaced with our own (no licence published).
- The dock is Aceternity's floating dock, restyled to DESIGN.md. Its magnification is a damped spring with no overshoot, off under reduced motion. It is the one exception to "150 ms transitions only".
- The dock's demo file and `@tabler/icons-react` were removed once confirmed unused (owner's request).
- Theme tokens come from DESIGN.md. The installed shadcn theme set Inter for headings and body, so it was replaced with Geist.

## Phase 2 screens

- Activity and Jobs read from two `security_invoker` views so filtering and paging happen in the database.
- The user's confirmed skills, work and education live in `profiles.background`, separate from parser output.
- The follow-up message is edited under Message Templates, next to the referral message.
- Blocked companies are left out of Jobs entirely, rather than shown with a disabled button.
- Controls that need unbuilt services (connect Gmail, LinkedIn import, test email, running the agent) are disabled or say that nothing happened.
- Approving marks emails `scheduled`; no sender exists yet.

## Phase 2 clean-up

- DESIGN.md's red stays as the fill, but text on it is black and red text uses a darker shade: white on #e54b4f is 3.8:1, below the 4.5:1 minimum.
- Below 1024px the Activity table becomes stacked cards, so status and Approve are never off-screen.
- Server Actions that change data are rate limited in Postgres (60 a minute; uploads 5; sign-in links 3 per address and 10 per IP in 10 minutes). The IP comes from `x-forwarded-for`, which is only trustworthy behind a proxy such as Vercel.
- Dates are formatted with date-fns (the brief asks for it), not `Intl.DateTimeFormat` as the web guidelines prefer.
- Form-control boundaries use a `--field` colour that reaches 3:1; DESIGN.md's lighter border stays everywhere else (owner: accessibility wins). A unit test checks the ratios.

## Plans and limits

Daily runs were set by the owner. The other numbers are still assumptions. Change them in `lib/plans.ts` and in a new `plan_limits` migration (a test keeps the two equal).

| Plan | Runs/day | Follow-ups | Emails/day | AI actions/day |
| --- | --- | --- | --- | --- |
| Trial | 2 | 1 | 15 | 0 |
| Sprint | 8 | 2 | 30 | 100 |
| All In | 8 | 2 | 40 | 200 |
| Until You Land | 8 | 2 | 40 | 200 |

- Default outreach mode is "Review before sending" on the Trial plan and while Gmail is in its first 7 days (or not connected); paid plans after that default to "Send automatically". It is stored only once the user chooses.
- Trial has no expiry date. An expired plan allows no runs or sends.

## Data model and safety

- Limits and outreach hard rules are enforced in Postgres (functions, triggers, partial unique indexes), not only in workers.
- Users cannot insert runs or outreach through the Data API, or change their plan or usage.
- Autopilot pause blocks Autopilot runs and all sends. A run you start yourself is still created.
- Added `run_contacts` (people found, including unverified ones) and `outreach.to_email`.
- `settings.auto_run` became `settings.autopilot`. The "when I'm inactive for N days" option is dropped: Autopilot now runs daily.
- Auto-reply is on by default for new users. Nothing sends until Gmail is connected.
- `boards`, `board_health` and `ingest_runs` replace `companies_sources`.

## Tooling

- pnpm replaced the initial npm install. TypeScript is pinned to 5.9 and TanStack Table to v8.
- Supabase CLI v3 writes `config.jsonc`. Analytics is off locally.
- `agent-browser` was installed globally for browser checks.
- A demo sign-in button exists only when `ENABLE_DEMO_LOGIN=true` outside production.
- Commits carry no AI co-author line (owner's request).

## Landing page performance

The drop to 81 had one cause: `next/link` and lucide's `Icon` are client modules shared with the signed-in app, and Next lists every chunk a shared module appears in. The public page therefore downloaded the whole app shell (about 360 kB of JavaScript instead of 100 kB). The landing and not-found pages now use plain links and an inline icon, and a unit test keeps it that way. Score after: 97.

## Ingestion and freshness

- A job is closed for absence only after a complete, successful crawl of its own board. Any unusable item, truncation or failure makes the crawl partial, which closes nothing.
- A site that answers 429 ends the run. What was already read is kept. Instahyre rate-limited the first local run, so its pace is one request every two seconds; it is not yet proven at full size.
- Pasted and demo jobs have no crawl, so they are exempt from the freshness window. Pasted jobs are checked live before a run.
- Companies typed or pasted by a user are visible only to that user.

## Match scoring

Weights are fitted to `docs/rules/match-calibration.md`. The regression test holds the measured agreement as a floor.

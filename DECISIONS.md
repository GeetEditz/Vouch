# Decisions

Newest requests win over the master brief. The spec changes are in `docs/SPEC-CHANGES.md`.

## Design

- **Not the brief's layout.** The brief's sidebar, runs bar, paste-link hero, job cards and stats strip closely matched an existing product (Happpy Agent). On request, the UI is now: a slim header, a floating dock for navigation (bottom bar on phones), and a "Today" page built around the agent log, a "Needs you" box, a totals ledger and matched jobs as rows. Features are unchanged. This overrides sections 3 and 4.1.
- The run meter is one tick per run, not four segments.
- Components from other libraries are listed in `THIRD_PARTY_NOTICES.md`. Each is restyled to DESIGN.md and has a real job. Not used: Bencho (its blocks fit pages that are not built yet: tag input, onboarding stepper) and Canvas UI (most effects need Chrome’s html-in-canvas API and are decorative). Skiper Pro items are paid and were not touched. atomix/ui publishes no licence file; check with its author before launch.
- The dock is Aceternity's floating dock, restyled to DESIGN.md. Its magnification is a damped spring with no overshoot, off under reduced motion. It is the one exception to "150 ms transitions only".
- `components/floating-dock-demo.tsx` was added as requested. The app does not render it; it is the only user of `@tabler/icons-react`.
- Theme tokens come from DESIGN.md. The installed shadcn theme set Inter for headings and body, so it was replaced with Geist.

## Phase 2 screens

- Activity and Jobs read from two `security_invoker` views so filtering and paging happen in the database.
- The user's confirmed skills, work and education live in `profiles.background`, separate from parser output.
- The follow-up message is edited under Message Templates, next to the referral message.
- Blocked companies are left out of Jobs entirely, rather than shown with a disabled button.
- Controls that need unbuilt services (connect Gmail, LinkedIn import, test email, running the agent) are disabled or say that nothing happened.
- Approving marks emails `scheduled`; no sender exists yet.

## Plans and limits

No message defining the `trial / sprint / allin / untilyouland` plans arrived, so these numbers are assumptions. Change them in `lib/plans.ts` and the `plan_limits` insert (a test keeps the two equal).

| Plan | Runs/day | Follow-ups | Emails/day | AI actions/day |
| --- | --- | --- | --- | --- |
| Trial | 4 | 1 | 15 | 0 |
| Sprint | 10 | 2 | 30 | 100 |
| All In | 15 | 2 | 40 | 200 |
| Until You Land | 15 | 2 | 40 | 200 |

- Trial has no expiry date. An expired plan allows no runs or sends.
- Change 1 mentions a separate "rule-based spec". It was not received; the summary in the change itself is what will be built.

## Data model and safety

- Limits and outreach hard rules are enforced in Postgres (functions, triggers, partial unique indexes), not only in workers.
- Users cannot insert runs or outreach through the Data API, or change their plan or usage.
- Autopilot pause blocks Autopilot runs and all sends. A run you start yourself is still created.
- Added `run_contacts` (people found, including unverified ones) and `outreach.to_email`.
- `settings.auto_run` became `settings.autopilot`. The "when I'm inactive for N days" option is dropped: Autopilot now runs daily.
- Auto-reply and send-automatically are on by default for new users, because Autopilot is the default experience. Nothing sends until Gmail is connected.
- `boards`, `board_health` and `ingest_runs` replace `companies_sources`.

## Tooling

- pnpm replaced the initial npm install. TypeScript is pinned to 5.9 and TanStack Table to v8.
- Supabase CLI v3 writes `config.jsonc`. Analytics is off locally.
- `agent-browser` was installed globally for browser checks.
- A demo sign-in button exists only when `ENABLE_DEMO_LOGIN=true` outside production.
- Commits carry no AI co-author line (owner's request).

## Known gaps

- Landing page Lighthouse (mobile, local) scores about 85–88 for performance against a target of 90. Accessibility, best practices and SEO are 96–100. To revisit in Phase 7.

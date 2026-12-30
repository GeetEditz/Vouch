# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- A guided tour. Each setup step points at what to do and what not to, with a “Show me how” button, and a short first look around the app opens the first time a new person reaches Today. Each tour opens once per account, not once per browser. “Take the tour” in Help starts it again.
- Admin overview, users and email queue pages, with PostHog numbers when a personal API key is set.
- The admin Ingestion page shows when new jobs are next collected, and how each scheduled job last went.
- Optional AI wording for referral emails, checked against the rules email and falling back to it.
- The evening summary can be emailed to your own address (off by default).
- "I know someone" on a job: draft a referral to a person you name, once their address verifies.
- Five more job boards.
- Opening Jobs asks for a fresh pull of the job boards, at most once every three hours. A “New” tag marks jobs listed in the last day.
- Browser test for the main analytics events (`pnpm test:analytics`).

### Changed

- A new landing page hero, with a product preview, a “See it work” section, a list of safeguards and a short FAQ. The footer no longer says every email carries an opt-out line.
- Uploading a resume also suggests your phone number and city for Talent details, and the city for your job preferences. They stay unsaved until you press Save.
- A run that finds nobody, or nobody with a verified email, now says why: how many people were checked and what was missing for each.
- Jobs open on Newest by default. Jobs with no posted date are placed by when Vouch first saw them.
- Emails no longer end with the “reply ‘stop’” line, which read as automated. Drafts saved earlier lose it before they are sent. A “stop” reply still blocks the address.
- A thin scrollbar in the site’s own colours, in light and dark mode.
- Opening the site while signed in goes straight to your dashboard instead of the landing page.
- Sign-in links always finish on the app's own address, so links from before an address change still work.
- After asking for a sign-in link, the page explains how to finish signing in.

### Removed

- "Continue with Google" sign-in. Sign in with an email link; Gmail sending is unchanged.

## [0.4.0] - 2026-12-01

Vouch now goes from a job to a sent referral request: it finds people at the company, verifies their work email, drafts a request for each, and sends the ones you approve from your own Gmail. It cannot read your mail.

### Features

- Run the agent on a matched job or a pasted job link; people search through SerpApi or SearchApi, addresses verified with Hunter.
- Referral email writer: one draft per person, worded differently for colleagues, with an optional line for managers and recruiters.
- Gmail connection with send-only permission, encrypted tokens, resume attachment, sending hours, daily cap and warm-up.
- "Send test email to myself".
- Record replies, refusals, stops and bounces by hand; follow-ups are drafted and wait for approval; a company that said no is paused for 30 days.
- Sending pauses itself when too many emails bounce.
- Daily Autopilot planner and an evening summary.
- New black and white landing page; Terms and privacy pages; Google sign-in.
- Privacy-friendly analytics (PostHog) with consent and masking.

### Fixes

- Runs look up a company's website when job boards don't give one.
- Trailing cities are removed from job titles.
- The run panel opens and closes immediately.
- Gmail refusals say why.

### Changed during this phase

- Mail reading, reply classification and auto-replies were built, then removed to keep to Google's send-only permission (see `docs/SPEC-CHANGES.md`).

### Known gaps

- Real sending has been proven only with a test to the sender's own address.
- No browser test for analytics events; dashboards unverified against real data.
- AI mode, billing, LinkedIn import and the daily summary email are not built.
- Google branding verification is pending; a `vercel.app` address may be refused.
- About 74 job boards of the 300 planned.

## [0.3.0] - 2026-11-30

Phase 3: jobs, matching and freshness.

### Added

- Rules-based resume parser, job matcher and job page extractor.
- Public job board adapters, the ingest and match workers, and a seeded board catalogue.
- Resume upload with parsed details to review, and six onboarding steps.
- Playwright smoke test.
- Only live jobs are offered: closing rules, a freshness window, "Verified live" on each job, a live check before running, and a Refresh button.
- Pasted job links are read and saved privately to you.
- Admin pages for job boards, ingestion and words the rules missed.
- `{{experience_line}}`, so emails never say "0 years".
- Match scoring calibration set and regression test.

### Changed

- Match scoring uses required skills; strong matches score higher and off-role titles lower.
- Greenhouse is listed lightly and ingestion runs in chained batches. Rate limits end a run without closing jobs.
- Demo data is hidden from real users.
- Form borders meet 3:1 contrast. The landing page no longer downloads the app's JavaScript.

### Fixed

- The last setup step no longer says that Gmail sending isn’t built yet.
- Matching asked for a column that didn't exist, so saving looked fine and matched nothing.
- "Experience: 3 years" and similar wordings were read as no requirement.
- Admin tables hid columns and buttons below desktop width.

### Known gaps

- Calibration: 9 of 13 "good" pairs score 70 or more. `lib/rules` branch coverage is 96.7%. 71 verified boards. Instahyre and hosted worker limits are untested.

## [0.2.0] - 2026-11-30

Baseline tag. Also includes the first part of the work listed under Unreleased.

### Added

- Sign-in, database schema with row level security, and the hard sending rules.
- Every screen of the app on demo data.

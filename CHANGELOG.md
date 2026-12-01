# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- "Run agent" finds people at the company, checks their addresses and writes drafts for you to approve. Nothing is sent yet.
- SerpApi and Hunter providers, with local stand-ins that can only address `.example` mail.
- Rules email writer.
- Run the agent from a pasted job link.
- Daily Autopilot planner (inactive until Gmail can be connected).
- Connect Gmail, with tokens stored encrypted, and a sender that stays off until SENDING_ENABLED is set.
- Replies are read and auto-replies drafted by rules (not yet connected to an inbox).
- People search through SerpApi or SearchApi.
- Runs look up a company's website by name when job boards don't give it.
- New black and white landing page, with a scrolling word reel and an outlined wordmark.
- Landing page buttons read "Vouch for me" on hover.
- Replies in threads Vouch started are read and sorted (not yet switched on): stop, bounce, a "no" pausing the company for 30 days, and to-dos.
- Auto-replies are drafted from your settings and held for you when anything is unclear (not yet switched on).\n- Approve held auto-replies; to-dos on Today; scam, bounce and out-of-office labels; a warning before running at a company that said no; a first-week notice.\n- Privacy-friendly product analytics (PostHog), off until a key is set, with a consent notice and a privacy page.
- Follow-ups are scheduled after each email that goes out (needs sending to be on).
- Vouch no longer reads mail: only permission to send is asked for. You record replies yourself, and each follow-up waits for approval.
- Terms of Service page, a fuller privacy page and a logo for the Google consent screen.
- Sending pauses by itself when more than 5% of the last 50 emails bounced.
- Send yourself a test email; an evening summary in notifications; a warning when the referral template loses the job link.
- Wording no longer promises sending, automatic sending, draft expiry or auto-replying, which don't exist yet.
- Optional extra line for managers and recruiters.
- When Gmail refuses to send, the message says why (for example, the Gmail API being switched off).
- Opening and closing a run's panel is immediate.
- Wording now says that approved emails are really sent.
- Connected Accounts offers Reconnect only when the Gmail connection has stopped working.
- Referral emails drop a trailing city from the job title and word the stock message differently for each contact.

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

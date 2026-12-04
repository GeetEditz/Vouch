# Spec changes received after the master brief

These override the master brief where they conflict. Recorded here so later phases build to them.

## 1. Dual engine: rules (default) + optional LLM

- `lib/engines/`, one interface per feature with `rules` and `llm` implementations:
  ResumeParser, JobMatcher, JobPageExtractor, EmailWriter, ReplyClassifier, AutoReplyWriter.
- `getEngine(feature, user)`: no `AI_ENABLED` or no key → rules; else the user's per-feature setting.
  LLM failure, 10 s timeout or zod-invalid output (after one retry) → rules for that call, logged. Users never see a feature break because of AI.
- Both return the same zod types. Record `engine` (and the model used) on every generated row; the Activity sheet shows a tiny mono "rules" / "AI" label.
- `ai_usage` per user/day/feature; per-plan daily limit (trial 0, sprint 100, allin 200, untilyouland 200). Over limit → silently rules.
- Rules engines:
  - Resume: unpdf text → section regex → skills dictionary (`lib/data/skills.ts`, ~400 skills + aliases) → date-range experience maths → regex contact/links → editable confirmation.
  - Matching: hard filters, then 60% skill overlap + 25% title synonym + 15% recency; templated reason.
  - Job page: Greenhouse/Lever/Instahyre APIs → JSON-LD JobPosting → OpenGraph/h1 → prefilled manual form.
  - Email: variables + spintax `{Hi|Hello}` + optional manager/recruiter lines.
  - Classification: strip quotes/signatures; STOP > NEGATIVE > category keywords with negation guard; confidence 1.0 only if every question matched and no negative signal, else < 0.75. 40+ fixtures.
  - Auto-reply: editable per-category snippets filled from `profiles.talent`; greeting + snippets + closing; auto-send only if all checks pass, else "Needs you" with prefilled draft.
- LLM engines: prompts in `lib/ai/prompts/`. Matching only re-ranks the top 30 rule-scored jobs. Email personalisation ≤ 120 words, no flattery, no invented facts, must keep `{{job_link}}`, else rules output. Rules STOP/NEGATIVE always beat the LLM. Auto-reply uses only talent, job and thread; missing value → needs_user.
- UI: Configure tab "Intelligence" after Auto Reply (global radio, default rules; collapsible per-feature selects; disabled with tooltip when unavailable; today's usage "37 / 200 AI actions today"). Message Templates shows "Vary wording" hint (rules) or personalise toggle (AI). Auto Reply tab always shows the snippets editor. `/upgrade` lists "AI-assisted replies & emails".
- `settings.intelligence`: `{ mode, overrides: { resume, matching, jobPage, emailWriting, replyClassification, autoReply } }`, all `rules`.
- Tests: shared fixtures through both engines (LLM mocked) give identical shapes; throw/invalid JSON → rules; rules stop/negative override LLM positive.
- README: "Works fully without AI. Add a key and set AI_ENABLED=true to unlock AI-assisted mode."

## 2. OpenRouter is the default LLM provider

- `openai` npm package, `baseURL https://openrouter.ai/api/v1`, headers `HTTP-Referer: NEXT_PUBLIC_APP_URL`, `X-Title: Vouch`.
- Env (all optional): `AI_ENABLED`, `AI_PROVIDER=openrouter`, `OPENROUTER_API_KEY`, `AI_MODEL`, `AI_MODEL_FAST`, `AI_MODEL_FALLBACKS` (comma list → OpenRouter `models` array).
- FAST model: resume, job page, classification, match reasons. Main model: email personalisation, auto-reply drafts.
- `response_format` json_object (json_schema where supported), always zod, one retry, then rules.
- Provider interface in `lib/ai/provider.ts`: `OpenRouterProvider` now; optional `AnthropicProvider` via `AI_PROVIDER`.
- Token usage from `usage` into `ai_usage`; store the model returned in the response.
- 429 / 402 → rules, log, admin notification "AI credits exhausted / rate limited". Never shown to end users.
- `/admin/ai` guarded by `ADMIN_EMAILS`: models, today's calls/tokens across users, "Test model" button (sample classification).
- Edge functions read the same vars (`supabase secrets set ...`). README: getting a key, choosing models, `:free` models are rate-limited.

## 3. Full Autopilot (core experience)

- Two modes: "I'll pick jobs" (checkboxes in /jobs, "Run agent on selected", rest automatic) or "Autopilot" (default for new users; trial still capped). "Auto Run" is renamed "Autopilot".
- Onboarding (~3 min): resume → confirm; preferences derived from resume (roles, experience, current city + Remote, min score 70, companies to avoid); talent details (skippable, "Auto-replies need these"); connect Gmail with send + readonly together; review templates + test email; choose mode → "Start agent" with summary "Every day Vouch will contact up to {runsPerDay} companies × {contactsPerCompany} people, follow up after {N} day(s), and reply to recruiters for you."
- Daily loop (pg_cron, user timezone): 06:00 ingest + matches; 08:30 autopilot-plan (active plan, Gmail connected, not paused; top matches ≥ min score, never run, not blocked, company not contacted in 60 days, max 1 job per company per day, up to runsPerDay); every minute process-run and send-scheduled; every 5 min sync-inbox and auto-reply; hourly schedule-followups; 19:30 daily digest email + notification.
- Controls: top-bar pill "Autopilot on" / "Paused" with one-click Pause/Resume (stops new runs and sends; scheduled items stay queued). Dashboard hero is an Autopilot panel (status, "Next email at 11:42", today's numbers, "Run now", Needs-you list on top). Autopilot default outreach mode is "Send automatically"; review drafts expire after 48 h with a reminder at 24 h. "Stop everything" (confirm dialog) pauses and cancels all scheduled sends and follow-ups.
- Safety: verified only; suppression; one referral thread per contact ever; plan email cap (hard max 40) with warm-up for new Gmail (days 1–3: 10/day, days 4–7: 20/day); auto-pause + notify on bounce rate > 5% over last 50 sends, Gmail quota/abuse errors, token expiry or plan expiry; stop company outreach on any reply; positive reply marks run "Replied" and notifies in-app + email; emails no longer carry a "reply 'stop'" line (dropped 2026-12-04 at the owner's request because it read as automated), but a "stop" reply still suppresses the address.
- `run_events(run_id, type, message, created_at)` feeds the Activity timeline. "Run by" shows Auto / You.
- Test: simulated end-to-end with mock providers and fake clock, asserting caps, window, warm-up and auto-pause.

## Open points (assumptions, see DECISIONS.md)

Change 1 mentions an earlier "NO LLM" instruction and a "rule-based spec", and refers to plans named trial / sprint / allin / untilyouland. No message defining those plans or their limits was received.

## 4. Job ingestion engine (Phase 3; tables are already in the schema)

Ideas ported from freehire (strelov1/freehire, MIT), not code. If any logic is ported closely, add "Portions adapted from strelov1/freehire (MIT)" to THIRD_PARTY_NOTICES.md.

- Rules: only public unauthenticated JSON APIs and public HTML with schema.org data. No app/browser impersonation, TLS spoofing, captcha/Cloudflare solving, proxy rotation or logins. Blocked source → mark board unhealthy and move on. User-Agent `VouchBot/1.0 (+{APP_URL}/bot)`. Respect robots.txt for HTML.
- `supabase/functions/_shared/sources/`: `Source { provider; kind: 'ats'|'aggregator'; fullListing; fetch(board, ctx): Promise<NormalizedJob[]> }`. NormalizedJob { externalId, title, company, companyDomain?, locations[], remote: boolean|null, employmentType?, expMin?, expMax?, salaryMinInr?, salaryMaxInr?, skills[], description?, url, applyUrl?, postedAt? }. Each adapter has a fixture unit test.
  - greenhouse: boards-api.greenhouse.io/v1/boards/{board}/jobs?content=true
  - lever: api.lever.co/v0/postings/{board}?mode=json (EU: api.eu.lever.co)
  - ashby: api.ashbyhq.com/posting-api/job-board/{board}?includeCompensation=true
  - recruitee: {board}.recruitee.com/api/offers/
  - keka: {board}.keka.com/careers/api/jobs/default/active (one request); company name best-effort from /careers/api/organization/default/careerportalinfo; job URL /careers/jobdetails/{id}
  - zoho: {board}/jobs/Careers → hidden `<input id="jobs" value="…">` (unescape → JSON); detail page only for new jobs
  - freshteam: {board}.freshteam.com/jobs?page=N until no new links; JSON-LD from detail pages for new jobs only
  - instahyre (aggregator, listing only): /api/v1/job_search?company_size={1|2|3}&limit=35&offset=N; boards "1","2","3"; stop at total_count or offset+limit > 10000; 1 req/s; no detail pages
  - jsonld: any careers URL → JobPosting blocks (pasted links, unknown ATS)
  - freehire (off by default): FREEHIRE_API_KEY; freehire.me/api/v1/jobs/search, India + tech, limit=100, honour X-RateLimit-* and Retry-After. README: keyless use is personal/non-commercial only.
- Boards: normalise and dedupe ids. 'pending' boards are crawled; first success → 'active'. Retire = status change + soft-close jobs. Never delete. Seed ~300 India-relevant companies across greenhouse/lever/ashby/keka/zoho/freshteam, each verified to return ≥ 1 job, plus the 3 Instahyre buckets.
- `lib/ats/recognize.ts`: recognize(url) → {provider, board}|null for boards.greenhouse.io, job-boards.greenhouse.io, jobs.lever.co, jobs.ashbyhq.com, *.recruitee.com, *.keka.com, *.zohorecruit.(com|in|eu), *.freshteam.com. Run on every Instahyre/JSON-LD/pasted URL and careers link; unknown → 'pending', added_by 'discovery'.
- Admin: /admin/boards (list, health, add, probe, retire); /admin/ingest (per provider last run, duration, boards ok/failed, new/updated/closed, open total, open-jobs chart).
- Edge function `ingest`: one pg_cron schedule per provider, staggered overnight (instahyre 02:00, keka 02:30, greenhouse 03:00 …), batched with a cursor in `ingest_runs`. Upsert on (source, external_id); only new/changed jobs queue matching.
  - Soft-close: full-listing providers 2-day grace; instahyre 14 days. Never hard-delete.
  - board_health: cooldown 1h, 6h, 24h, 72h; 5 failures → admin notification; success resets.
  - Per-host limiter 2 req/s (instahyre 1); any 429 pauses the host for Retry-After or 60 s doubling.
  - Detail budget per run (~300), new jobs newest first.
  - Listed but stored zero → failed. One board never aborts the run.
  - Cross-source dedupe by fingerprint; ATS copy wins over aggregator in /jobs.
- Normalisation (dictionaries only, null if unsure): Indian city aliases + Remote; experience regex; INR salary parser to annual min/max; shared skills dictionary; tech-only filter.

This replaces the brief's `companies_sources` table and the single `ingest-jobs` function.

## 5. Approve, then send (2026-11-30)

Owner's request: as soon as emails are found and drafted there must be an obvious Approve button, and the backend scheduler must then send the email. The button is on the Activity row, the run sheet and "Approve all". The sender (`send-scheduled` + Gmail OAuth, Phases 4–5) must pick up `outreach` rows in status `scheduled`. Until then the UI says nothing has gone out; remove `APPROVED_NOTE` when the sender ships.

Open question: should "Review before sending" become the default? Change 3 made "Send automatically" the Autopilot default.

## 6. Owner's answers (2026-11-30)

1. Default outreach mode: "Review before sending" for Trial users and any Gmail account in warm-up (first 7 days); paid plans after warm-up default to "Send automatically". Always changeable. One demo user seeded in each mode. (Resolves the open question above and overrides change 3's default.)
2. Runs per day: Trial 2, Sprint 8, All In 8, Until You Land 8.
3. A rule-based spec will be pasted next. Use it ONLY for the RULES engines in the dual-engine design. Ignore its "NO LLM / remove AI keys / delete LLM code" lines; dual engine + OpenRouter still apply. **Not yet received.**
4. Google Cloud setup waits until Phase 5.

## 5. Job freshness (2026-11-30): only live jobs, verified before any action

1. Crawl: ATS providers every 4 h, Instahyre every 2 h. Store `last_seen_at` each time a job appears.
2. Closing: full-listing ATS: missing from a **successful** crawl → closed immediately; failed or partial crawl closes nothing. Instahyre: not seen for 3 days → closed, plus a `public_url` re-check (404/410/"no longer accepting") within the budget. Past `validThrough`/expiry → closed. Closed jobs never appear in /jobs, recommendations or Autopilot; they stay in the database for history and Activity.
3. Display only jobs seen within 24 h (ATS) / 72 h (Instahyre). Show "Verified live 2h ago" (mono, muted) on each card and job sheet.
4. `verifyJobLive(job)` before any action (8 s timeout). Live → proceed. Closed → mark closed, "This job just closed", no daily run used, Autopilot takes the next best. Unknown → manual runs ask "Couldn't confirm this job is still open. Run anyway?"; Autopilot skips. Before sending a scheduled referral, re-verify if last verified > 12 h ago; closed → cancel the run's unsent emails and mark it "Job closed".
5. "Refresh" on a card/sheet re-checks one job (rate limited per user).
6. Tests: closing logic, failed crawl closes nothing, freshness filter, `verifyJobLive` per provider, Autopilot skipping closed/unknown, cancel-on-close before send.

This replaces review decision 4 ("keep expired postings visible with a badge"): closed jobs are now hidden.

## 6. Answers and fixes before Phase 4 (2026-11-30)

Answers to `rules/open-questions.md`:
1. Under 1 year never say "0 years". Internship months > 0 → "with {N} months of internship experience at {company}"; otherwise "a recent {degree} graduate". Variable `{{experience_line}}`, used in the default template.
2. Internships may be mentioned, always labelled as internships.
3. "Familiar with" skills are never mentioned in emails or auto-replies.
4. Miss logging: single unrecognised terms + engine + category only. No message text, names, emails or user ids.

A. Match calibration: score against required skills when distinguishable from nice-to-have, else matched / min(job skills, 8); core 1.0, familiar 0.5. 60 real postings × 3 profiles labelled good/ok/bad in `rules/match-calibration.md`; tune so good ≥ 70, ok 50–69, bad < 50; report before/after and agreement; regression test.
B. Greenhouse: list with `content=false`, fetch details only for new jobs within a per-run budget; small batches of boards (about 10) with a cursor in `ingest_runs`, chained until done.
C. Keka/Recruitee/Freshteam: probe 3 boards known to exist per provider, log URL, status and first 300 characters, fix the adapter. Only seed probed boards. Run `recognize()` on every ingested URL to discover boards (pending).
D. `is_demo` on seed data; demo jobs and companies only for demo users, never in production; tested.
E. Finish Phase 3: pasted job links in the UI, /admin/boards, /admin/ingest, /admin/rules-misses, miss logging, coverage for lib/rules (aim 100% branch). Optional AI engines wait until after Phase 4.

## 2026-12-01: Vouch no longer reads mail (owner decision)

Dropped to avoid Google's restricted-scope security assessment. Only `gmail.send` is requested. Removed: inbox sync, automatic reply detection and classification, auto-replies, reply to-dos, scam flags, the learning period. The user records "replied", "said no", "stop" or "bounced" on a sent email, and the same database rules apply. Follow-ups are drafted and each needs approval. The pure rules engines (`lib/rules/classify.ts`, `auto-reply.ts`) and the tables are kept but unused.

This changes the hard rule "stop follow-ups as soon as anyone replies": it now holds from the moment the user records the reply, and no follow-up is ever sent without approval.

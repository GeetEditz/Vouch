# Rules engine spec

For the `rules` implementations in the dual-engine design. The LLM engines, OpenRouter and fallback logic stay as specified in `SPEC-CHANGES.md`. Any "no LLM / remove AI keys / delete LLM code" wording in the original is to be ignored (owner's instruction).

Build with their phases: resume, matching and job page in Phase 3; email writing in Phase 4; classification and auto-reply in Phase 6.

## 1. Resume parsing (`RulesResumeParser`)

- Text with `unpdf` (Node and edge); fallback `pdf-parse`.
- Sections: split on common headings (Experience, Work Experience, Education, Skills, Projects, Certifications), case-insensitive.
- Skills: curated dictionary (about 400 tech skills with aliases: "reactjs"/"react.js" → "react", "node"/"nodejs" → "node.js", "js" → "javascript", "postgres" → "postgresql"), word-boundary matching.
- Experience: parse date ranges ("Jan 2022 – Present", "2021-2023", "06/2022 - 03/2024") in the Experience section, merge overlaps, sum months → years (1 decimal). Fallback `(\d+(\.\d+)?)\+?\s*(years|yrs)`.
- Name = first non-empty line; email, phone, links by regex (github.com, linkedin.com/in, portfolio).
- Always show the result in an editable form. Profile data is the source of truth.

## 2. Job matching (`RulesJobMatcher`)

- Hard filters: blocked companies, location/remote, experience range (±1 year).
- Score 0–100 = 60% skill overlap (matched job skills / total job skills, normalised) + 25% title match (token overlap of job title and target roles, with synonym groups) + 15% recency (posted ≤ 3 days = full, decaying to 0 at 30 days).
- Synonym groups: `full stack, fullstack, mern, mean` · `frontend, front end, ui developer, react developer` · `backend, back end, node developer, api developer` · `software engineer, software developer, sde, developer`.
- Store `matched_skills` and a templated reason, e.g. "Matches 5 of 7 skills · Title fits Full Stack · Posted 2 days ago".

## 3. Job page extraction (`RulesJobPageExtractor`)

- Known sources (Greenhouse, Lever, Ashby, Keka, Instahyre…) → their APIs through the ingestion adapters.
- Other URLs: (a) schema.org `JobPosting` JSON-LD, (b) OpenGraph/meta + `<h1>`, (c) company domain from the URL. Strip HTML, run the skills dictionary, experience regex `(\d+)\s*[-–to]+\s*(\d+)\s*years`.
- Missing title or company, or a blocked fetch (LinkedIn) → prefilled form (Title, Company, Domain, Location, Description).

## 4. Email writing (`RulesEmailWriter`)

- Render templates with variables exactly as the user wrote them.
- "Vary wording" spintax (`{Hi|Hello} {{employee_first_name}}`, `{was hoping|wanted to ask if} you might refer me`), a random variant per contact so colleagues don't get identical emails. Hint and example under the editor when Email writing = Rules.
- Optional per-role lines: contact title with manager/lead/head → "Manager line"; recruiter/talent/HR → "Recruiter line". Both optional and editable.

## 5. Reply classification (`RulesReplyClassifier`, `lib/replies/classify.ts`)

- Normalise: lowercase; strip quoted mail (`>` lines and everything after "On … wrote:"); strip the signature after `--` or a closing "Regards"/"Thanks" block.
- STOP (highest priority): "stop", "unsubscribe", "remove me", "don't contact", "do not email", "not interested" → sentiment `stop`, suppress, cancel follow-ups, no reply.
- NEGATIVE: "position (has been|is) (filled|closed)", "unfortunately", "not hiring", "no openings", "can't/cannot/unable to/not able to refer" → negative, no auto-reply, notify.
- POSITIVE: "referred", "i'll refer", "will refer", "happy to refer", "shared your profile", "forwarded", "referral link", "apply here", "schedule", "call", "interview".
- Category keywords:
  - `talent_details`: ctc, salary, compensation, package, lpa, "currently drawing", expected, notice period, "how soon can you join", joining, relocat, "current location", "where are you based", "work from office", wfo, hybrid
  - `email_source`: "how did you get my email", "where did you find", "how do you have my"
  - `application_next_step`: "referral link", "apply through", "apply on", "careers page", portal, "fill the form", "submit your application"
  - `resume_cv`: resume, cv, "updated profile", "share your profile"
  - `job_details`: "job id", requisition, "req id", "which role", "which position", "job link", posting
  - `connect_further`: linkedin, "connect with", call, "hop on", meeting, "phone number", "contact number"
  - `confirmations`: "are you interested", "still interested", confirm, "please acknowledge", "received your"
  - `assessments`: assessment, assignment, "coding test", "online test", hackerrank, "take home", "screening test"
- Negation guard: a phrase preceded within 4 words by "don't | do not | no need | not required | not needed | already" doesn't count.
- Output the shared Classification schema. Confidence 1.0 only if every question-like sentence (ends with `?` or starts with could/can/please/kindly/share/send/what/how/when/are/do) matched at least one category and there is no negative or uncertain signal; otherwise < 0.75.
- The STOP and NEGATIVE detectors also run in AI mode and always override the LLM.
- Tests: ≥ 40 realistic replies in `tests/fixtures/replies.ts` (superseded by the 150 below).

## 6. Auto-reply (`RulesAutoReplyWriter`)

- Editable per-category snippets (Configure → Auto Reply), filled from `profiles.talent`; include only sentences whose values exist.
  - talent_details: "My current CTC is {{current_ctc}} and my expected CTC is {{expected_ctc}}. My notice period is {{notice_period}}, I'm currently based in {{current_location}} and {{relocation_line}}."
  - resume_cv: "I've attached my latest resume." (and attach the PDF)
  - job_details: "I'm interested in the {{job_title}} role — here's the posting: {{job_link}}."
  - application_next_step: "Thanks! I'll apply through the link you shared and let you know once done."
  - connect_further: "I'd be happy to connect. Here's my LinkedIn: {{linkedin_url}}{{phone_line}}."
  - confirmations: "Yes, I'm definitely interested in this opportunity."
  - email_source: "I found your contact while looking for people at {{company_name}} who could help with a referral — apologies if this was unexpected."
  - assessments: "Thanks for sharing — I'll complete the assessment and get back to you within the given timeline."
- Reply = "Hi {{sender_first_name}}," + snippets for detected categories in a fixed order + "Thanks,\n{{my_name}}". Sent in-thread after the configured delay.
- Auto-send only when all detected categories are enabled, confidence ≥ 0.75, sentiment is not negative/stop, every needed profile value exists, and the user hasn't replied in the thread since. Otherwise "Needs you" with the prefilled draft (edit and send in one click).

**To reconcile when building:** the snippets above differ from `DEFAULT_SNIPPETS` in `lib/settings.ts` and use extra variables (`relocation_line`, `linkedin_url`, `phone_line`, `sender_first_name`); the category is `resume_cv` here and `resume` in the settings schema.

---

# Exhaustive case handling

These engines replace AI, so they must be bulletproof.

**Core principle:** every input ends in a defined outcome. Known pattern → handle it correctly. Unknown or ambiguous → safe default (empty field, ask the user, or "Needs you"). Never guess, never crash, never send something wrong.

1. **Before coding each engine**, write `docs/rules/<engine>-cases.md` listing every case (normal, variations, edge, malformed, adversarial). **Show the list to the owner for review**, then implement and test each one.
2. Minimum cases:
   - **Resume parser:** columns/tables; image-only PDF (tell the user, manual form); Word exports; missing sections; headings like "Professional Journey", "Tech Stack"; dates `Jan'22`, `01/2022`, `2022–Present`, "Current", "Till date", "Now"; overlapping jobs; internships counted separately; freshers with 0 years; gaps; multiple emails/phones; Indian phones (+91, 0-prefix, spaces); skills inside sentences; aliases and casing; false positives (Go, C vs C++/C#, R, Java vs JavaScript, Swift in names); non-English characters; very long; empty; password-protected; wrong type; > 5 MB.
   - **Matcher:** no skills; no location; "Multiple locations"; "Pan India"; "Remote (India only)"; hybrid; experience missing or "Fresher"; "0-1 yrs"; "5+ years"; senior titles with no years; duplicate skills; synonyms; title noise ("Urgent hiring!!", "Hiring for SDE 2 | Bangalore"); seniority mismatch (SDE-3/Lead/Principal for a 2-year candidate scores low).
   - **Extractor:** multiple JSON-LD blocks; `@graph`; malformed JSON; HTML-encoded descriptions; relative URLs; redirects; 403/404/timeout; JavaScript-only pages (manual form); non-job pages.
   - **Email writer:** missing variables (never send "Hi {{employee_first_name}}": fall back to "Hi there" or block); initials and titles (Dr., Mr., A. Sharma, ALL CAPS); single names; unbalanced spintax; very long company names; special characters; links never broken.
   - **Classifier:** multiple questions; across paragraphs; bullet questions; forwarded mail; out-of-office ("out of office", "on leave", "automatic reply", "away until": ignore, hold follow-ups until the return date if stated); bounces (mailer-daemon, "delivery failed": mark invalid and suppress); a different person at the same company; a new thread; one-word replies ("Sure", "Done", "Ok", "👍"); emojis; Hinglish ("bhai referral kar diya", "share karo resume"); typos (resum, notic period, "ctc?"); negations; anything uncertain (sarcasm included) → Needs you; HTML-only; very long; empty body with attachment.
   - **Auto-reply:** missing profile values (drop the sentence; if the main ask can't be answered → Needs you); categories in natural order; never repeat an answer given earlier in the thread; never reply twice to one message; never reply to auto-replies, bounces or no-reply addresses.
3. **Tests:** table-driven, one per documented case. Minimum fixtures: resume 25 (realistic generated text), matcher 40 pairs, extractor 20 pages, email 30, classifier 150, auto-reply 40. Property/fuzz tests (garbage never throws). Golden-file snapshots. **100% branch coverage on `lib/rules/**`.**
4. Keyword lists, synonyms, aliases and city/skill dictionaries live in `lib/rules/data/*.ts`, not in logic.
5. **Learning loop:** on "unknown" or confidence < 0.75, log anonymised text and what was missed to `rules_misses`; also log when the user fixes a parsed field or edits a Needs-you draft. Admin page `/admin/rules-misses` shows the most common misses.
6. **Explainable:** store which rule or keyword matched (e.g. `matched: ["notice period", "ctc"]`) and show "Why: matched 'notice period', 'ctc'" in the Activity sheet.

Note: item 4 places data in `lib/rules/data/`, which supersedes `lib/data/skills.ts` above, and item 1 of part 5 names `lib/replies/classify.ts`; with 100% coverage required on `lib/rules/**`, the classifier belongs under `lib/rules/`.

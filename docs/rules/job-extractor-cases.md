# RulesJobPageExtractor: cases

**For your review. No engine code is written yet.**

**Contract:** `extract(url) → { status, job, missing[], matched[] }`. `status` is `ok`, `needs_input` (prefilled form) or `rejected`.

**Order:** known ATS API → JSON-LD `JobPosting` → OpenGraph/meta + `<h1>` → prefilled form. **Safe default:** without both a title and a company, never create a job; show the form.

## URL safety (the server fetches what a user pastes)

| ID | Case | Outcome |
| --- | --- | --- |
| U1 | Not http or https (`file:`, `javascript:`, `data:`) | `rejected` |
| U2 | `localhost`, `127.0.0.0/8`, `::1`, private ranges, `169.254.169.254` | `rejected` |
| U3 | A public name that resolves to a private address | `rejected` (check the resolved address) |
| U4 | Redirect to a private address | `rejected` at that hop |
| U5 | More than 5 redirects or a loop | `needs_input` |
| U6 | Credentials in the URL | `rejected` |
| U7 | Non-standard port | `rejected` unless 80 or 443 |
| U8 | Longer than 2,000 characters or not a URL | `rejected` |
| U9 | Tracking parameters (`utm_*`, `gh_src`, `lever-source`) | Stripped before de-duplication |

## Fetching

| ID | Case | Outcome |
| --- | --- | --- |
| P1 | 200 HTML | Parse |
| P2 | 403, 401, 429, 999 or a challenge page | `needs_input`; no retries against blocks |
| P3 | 404 or 410 | `needs_input`: "This posting seems to be gone" |
| P4 | 5xx | One retry with backoff, then `needs_input` |
| P5 | Over 10 s | `needs_input` |
| P6 | Over 3 MB | Stop reading; parse what arrived |
| P7 | Not HTML (PDF, image, JSON) | `needs_input` |
| P8 | Non-UTF-8 charset | Decode by declared charset |
| P9 | robots.txt disallows the path | `needs_input` (we don't fetch it) |
| P10 | LinkedIn | Not fetched; `needs_input` |
| P11 | JavaScript-only shell (almost no text) | `needs_input` |
| P12 | Login wall | `needs_input` |

## Known sources

| ID | Case | Outcome |
| --- | --- | --- |
| A1 | Greenhouse (`boards.` and `job-boards.greenhouse.io`) | API by board and job id |
| A2 | Lever, including the EU host | API |
| A3 | Ashby, Recruitee, Keka | Adapter, then pick the job by id |
| A4 | Instahyre job URL | JSON-LD/meta only (no detail API, per the ingestion rules) |
| A5 | ATS board URL with no job id | `needs_input`: "Paste a link to one job" |
| A6 | Job id not on the board | `needs_input` |
| A7 | API shape changed | Fall through to HTML; log it |
| A8 | Company site embedding Greenhouse (`gh_jid`) | Use the Greenhouse API when the board is identifiable |
| A9 | Any recognised board | Add it to `boards` as `pending` |

## JSON-LD

| ID | Case | Outcome |
| --- | --- | --- |
| J1 | One `JobPosting` | Use it |
| J2 | Several blocks, one is `JobPosting` | Pick it |
| J3 | Inside `@graph` or an array | Found |
| J4 | `@type` as an array | Found |
| J5 | Several `JobPosting`s | The one matching the page URL; else `needs_input` |
| J6 | Malformed JSON | Skip that block, try others |
| J7 | Raw newlines or control characters inside strings | Repair once, else skip |
| J8 | HTML-encoded or HTML description | Decode, strip tags, keep line breaks |
| J9 | `hiringOrganization` as a string or object | Both |
| J10 | `jobLocation` as object, array or missing | All handled |
| J11 | `jobLocationType: TELECOMMUTE` | Remote |
| J12 | `experienceRequirements` text or months | Converted to years |
| J13 | `baseSalary` in INR | Annual min/max; other currencies ignored |
| J14 | `validThrough` in the past | Still extracted, flagged "may be closed" |
| J15 | Relative `url` or logo | Resolved against the page |

## Fallbacks

| ID | Case | Outcome |
| --- | --- | --- |
| M1 | `og:title` like "Frontend Engineer at Acme" or "Acme \| Frontend Engineer" | Split into title and company |
| M2 | `og:site_name` | Company candidate, unless it's a job board |
| M3 | Only `<h1>` | Title candidate; company from domain |
| M4 | Company from domain on an ATS or job-board host | Never (it isn't the employer) |
| M5 | `<h1>` is "Careers", "Jobs", "Open positions" | Not a title |
| M6 | Not a job page (blog, home page, product) | `needs_input` |
| M7 | A list of many jobs | `needs_input`: "Paste a link to one job" |

## Text fields

| ID | Case | Outcome |
| --- | --- | --- |
| X1 | Skills | Dictionary over title and description |
| X2 | `2-5 years`, `2 to 5 yrs`, `2–5 Years` | 2 and 5 |
| X3 | `3+ years`, `minimum 3 years` | Minimum 3 |
| X4 | "Founded 10 years ago", "5 years warranty" | Not experience |
| X5 | Several experience figures | The one nearest "experience" |
| X6 | "Senior" with no figure | Experience left empty |
| X7 | `₹12L – ₹18L`, `12-18 LPA`, `INR 50,000 per month` | Annual min/max |
| X8 | `<script>`, `<style>`, event handlers in descriptions | Removed; stored as plain text |
| X9 | Description over 20,000 characters | Truncated |
| X10 | Random HTML (fuzz) | Never throws |

## Questions for you

1. **U2–U4 are non-negotiable** for a server that fetches pasted links; I'm listing them so you know they exist.
2. **P9:** if robots.txt disallows a page the user pasted themselves, I plan not to fetch it, as your ingestion rules say. Agree?
3. **J14:** keep expired postings with a warning, or reject them?

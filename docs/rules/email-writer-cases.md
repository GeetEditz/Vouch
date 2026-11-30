# RulesEmailWriter: cases

**For your review. No engine code is written yet.**

**Contract:** `write(template, facts, contact, job) → { status, subject, body, blockedBy[], matched[] }`. `status` is `ready` or `blocked`. **Safe default:** anything that would look broken or untrue to the person receiving it blocks the email; it is never sent "mostly right".

It only writes text. Who may be emailed (verified address, suppression list, one thread per contact, caps, window) is enforced by the database and the sender, not here.

## Names

| ID | Case | Outcome |
| --- | --- | --- |
| N1 | "Priya Iyer" | First name "Priya", full name "Priya Iyer" |
| N2 | Honorifics: "Dr. A. Sharma", "Mr Rahul Verma", "Prof." | Honorific dropped |
| N3 | Leading initial: "A. Sharma", "K V Raman" | First name is the first full word ("Sharma", "Raman"). See question 1 |
| N4 | ALL CAPS or all lower case | Title-cased ("PRIYA" → "Priya"); mixed case ("McDonald", "DeSouza") left alone |
| N5 | One word: "Prakash" | Used as both |
| N6 | Suffixes and noise: "Priya Iyer, PMP", "Rahul (He/Him)", emoji, "✨ Neha" | Stripped |
| N7 | Hyphens, apostrophes, non-English letters: "Anne-Marie", "D'Souza", "José", Devanagari | Kept as written |
| N8 | No usable name (empty, an email address, a company name, only initials) | "Hi there" |

## Variables

| ID | Case | Outcome |
| --- | --- | --- |
| V1 | All variables known and filled | `ready` |
| V2 | Unknown variable (`{{salary}}`, typo, old `{{my_experience_years}}`) | `blocked`, naming it |
| V3 | `{{my_name}}`, `{{job_title}}`, `{{company_name}}` or `{{job_link}}` empty | `blocked` |
| V4 | `{{my_headline}}` empty | `blocked` only if the template uses it |
| V5 | `{{experience_line}}` | Always the built phrase; never "0 years"; at most two internship employers |
| V6 | A value containing `{{…}}` or `{a|b}` (a job title like "SDE {Platform|Data}") | Inserted literally, never expanded |
| V7 | Spaces inside braces: `{{ my_name }}` | Same as without |
| V8 | Unclosed `{{my_name` or stray `}}` | `blocked` |
| V9 | Template mentions a "familiar" skill variable | No such variable exists; familiar skills never appear |

## Vary wording (spintax)

| ID | Case | Outcome |
| --- | --- | --- |
| S1 | `{Hi|Hello}` | One option, chosen per contact |
| S2 | Same contact, written twice | Same result (seeded by contact and run), so a retry doesn't change the text |
| S3 | Colleagues at one company | Different variants where options allow |
| S4 | Empty option `{really |}` | Allowed |
| S5 | Nested `{a|{b|c}}` or unbalanced braces | `blocked` |
| S6 | Braces with no `|` ("{sic}") | Left as written |

## Role lines (optional, editable)

| ID | Case | Outcome |
| --- | --- | --- |
| R1 | Title with manager, lead, head, director | Manager line added if the user set one |
| R2 | Recruiter, talent, HR, people partner | Recruiter line added if set |
| R3 | "Product Manager", "Program Manager" | Not a hiring manager: no line |
| R4 | Both match ("HR Manager") | Recruiter line only |
| R5 | No title | No line |

## Subject and body

| ID | Case | Outcome |
| --- | --- | --- |
| B1 | Opt-out line | Appended once, even if the template already has it |
| B2 | Newlines or control characters in a subject value | Removed (no header injection) |
| B3 | Subject over 150 characters (long titles, company names) | Job title shortened at a word boundary; company kept |
| B4 | Empty subject or body | `blocked` |
| B5 | Job title noise: "Urgent hiring!! SDE 2 | Bangalore | Req 4411" | Cleaned to "SDE 2" |
| B6 | Company suffixes: "Pvt Ltd", "Private Limited", "Inc." | Dropped in the text |
| B7 | Job link | Placed unchanged; never wrapped, shortened or broken across lines |
| B8 | Special characters and emoji in values | Kept; plain text, no HTML injection |
| B9 | "a" or "an" before a headline or degree | Correct article |
| B10 | Blank lines left by an empty optional line | Collapsed |
| B11 | Body over 2,000 characters | `blocked`: too long for a referral request |
| B12 | `{{job_link}}` removed from the referral template by the user | Allowed, with a warning in the editor |

## Follow-ups

| ID | Case | Outcome |
| --- | --- | --- |
| F1 | Follow-up | Subject is "Re: " plus the original subject, once, so it stays in the thread |
| F2 | Same contact | Same name form and variant style as the first email |
| F3 | Second follow-up | Uses the follow-up template again with a different variant |

## Fuzz and golden tests

Random input never throws. At least 30 table cases, golden snapshots of the default templates for each experience situation, and 100% branch coverage.

## Questions for you

These change what recipients see, so they are yours to decide. Each has a recommendation.

1. **Leading initials** ("A. Sharma"): greet "Hi Sharma", or "Hi there"? **Recommend "Hi there"**, since a surname alone can read as curt.
2. **Your name in the sign-off:** full name, as now? **Recommend yes.**
3. **Resume attachment:** referral email only, not follow-ups, as the settings do now? **Recommend yes.**
4. **Role lines:** ship them empty (off until you write one), or with suggested text? **Recommend empty**, so nothing you haven't read is ever sent.

# RulesReplyClassifier: cases

**Approved by the owner on 2026-11-30**, with the additions below. Implemented in `lib/rules/classify.ts`.

**Contract:** `classify(message) → { sentiment, categories[], isStop, confidence, kind, holdUntil?, matched[] }`. `kind` is `reply`, `out_of_office`, `bounce` or `ignore`. **Safe default:** anything uncertain gets confidence below 0.75 and goes to "Needs you". Nothing uncertain is ever answered automatically.

## Reading the message

| ID | Case | Outcome |
| --- | --- | --- |
| R1 | Quoted history (`>` lines, "On … wrote:") | Removed before reading, so our own words aren't classified |
| R2 | Signature after `--` or "Regards"/"Thanks" block | Removed |
| R3 | HTML-only message | Turned into text |
| R4 | Very long message | First 5,000 characters; confidence lowered |
| R5 | Empty body, attachment only | Needs you |
| R6 | Forwarded mail | Needs you |

## Order of precedence

| ID | Case | Outcome |
| --- | --- | --- |
| P1 | STOP: "stop", "unsubscribe", "remove me", "don't contact/email", "not interested" | `stop`: add to suppression, cancel follow-ups, **no reply** |
| P2 | "stop" inside another sense ("non-stop", "bus stop", "I'll stop by") | Not a stop |
| P3 | NEGATIVE: position filled/closed, "not hiring", "no openings", "can't refer", "unfortunately" | `negative`: no auto-reply, notify, stop follow-ups for the company |
| P4 | POSITIVE: "I've referred you", "happy to refer", "shared your profile", "referral link", "schedule a call" | `positive`: run marked Replied, notify |
| P5 | Both positive and negative words | Needs you |
| P6 | Anything else | `neutral` |

## Categories

`talent_details`, `email_source`, `application_next_step`, `resume`, `job_details`, `connect_further`, `confirmations`, `assessments`, matched by the keywords in `docs/rules-engine-spec.md`.

| ID | Case | Outcome |
| --- | --- | --- |
| C1 | One question, one category | That category |
| C2 | Several questions, across paragraphs or bullets | All of them, in order |
| C3 | Negation: "no need to send your resume", "already have your CV" | That category doesn't count |
| C4 | Typos ("resum", "notic period", "ctc?") | Matched |
| C5 | Hinglish ("share karo resume", "bhai referral kar diya") | Matched where clear, else Needs you |
| C6 | A question matching no category | Confidence below 0.75 |
| C7 | One word or emoji ("Sure", "Done", "👍") | Needs you |
| C8 | Sarcasm or mixed signals | Needs you |

## Not a person's reply

| ID | Case | Outcome |
| --- | --- | --- |
| N1 | Out of office, automatic reply, "on leave until 5 Dec" | `out_of_office`: ignore; hold follow-ups until the date if given |
| N2 | Bounce (mailer-daemon, "delivery failed", "address not found") | `bounce`: address marked invalid and suppressed |
| N3 | Temporary delivery delay | `ignore` |
| N4 | From a no-reply address | `ignore` |
| N5 | A different person at the same company, new thread | Needs you; follow-ups for the company stop |

## Additions (approved)

| ID | Case | Outcome |
| --- | --- | --- |
| P1a | "Not interested" | A stop: that person is suppressed for good |
| P3a | Any negative reply | Follow-ups to everyone there stop; no new runs to that company for 30 days, unless you override |
| C5a | Hinglish | Needs you, unless the keyword is unambiguous |
| X1 | Application next step, or an assessment | A to-do with the link, a notification, and a reminder after 24 hours. Never claimed as done |
| X2 | Asks for money, a fee or deposit; Aadhaar, PAN, bank details or OTP; WhatsApp-only or Telegram; a shortened link; urgent mail from outside the company's domain | `suspicious`: no auto-reply, no follow-ups, "Possible scam" label and a notification saying why. Checked before everything except bounces and out-of-office |
| X3 | Reply from a different address than the one written to | Linked to the thread, Needs you |
| X4 | Only a link or an attachment | Needs you, and a to-do |
| X5 | Positive plus a question | Marked positive, and the question is answered under the normal sending rules |

## Tests

At least 150 realistic replies in table form, golden output, fuzz input never throws, 100% branch coverage.

## Decisions (2026-11-30)

1. "Not interested" counts as stop.
2. A "no" stops follow-ups to that company and pauses new runs there for 30 days.
3. Hinglish goes to Needs you unless the keyword is unambiguous.

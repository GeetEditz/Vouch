# RulesAutoReplyWriter: cases

**For your review. No engine code is written yet.**

**Contract:** `compose(classification, profile, job, thread) → { status, body, attachResume, reasons[] }`. `status` is `send`, `needs_you` or `none`. **Safe default:** `needs_you` with the draft filled in.

## When it may send by itself

All of these, or it is not sent: auto-replies switched on; every detected category switched on; confidence at least 0.75; sentiment not negative or stop; every value the answer needs is on your profile; the thread was started by Vouch; you haven't replied in it yourself since.

| ID | Case | Outcome |
| --- | --- | --- |
| A1 | All conditions met | `send` after your chosen delay |
| A2 | Any condition not met | `needs_you`, saying which |
| A3 | Stop, bounce, out of office, no-reply sender | `none` |
| A4 | Same message handled already | `none` (never twice) |
| A5 | You replied before the delay ended | `none` |
| A6 | The job closed since | `needs_you` |

## What it says

| ID | Case | Outcome |
| --- | --- | --- |
| B1 | Greeting | "Hi {first name}," or "Hi there," |
| B2 | One snippet per category, in a natural order | From Configure → Auto Reply |
| B3 | A sentence needing a missing value | Dropped; if it was the main question, `needs_you` |
| B4 | A category already answered earlier in the thread | Not repeated |
| B5 | Resume asked for | Attached; if there is no resume, `needs_you` |
| B6 | Sign-off | "Thanks,\n{your full name}" |
| B7 | Values with line breaks or braces | Inserted as plain text |
| B8 | "Familiar with" skills | Never mentioned |
| B9 | Internships | Always labelled as internships |

## Tests

At least 40 cases, golden output, fuzz input never throws, 100% branch coverage.

## Questions for you

1. **Salary (current and expected CTC):** send automatically when asked, or always ask you first? **Recommend ask you first**: it is hard to take back.
2. **Phone number:** share automatically? **Recommend ask you first.**
3. **First week after connecting Gmail:** hold every auto-reply for approval? **Recommend yes.**

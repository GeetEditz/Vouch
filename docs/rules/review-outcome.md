# Owner's review of the case lists (2026-11-30)

"Go with your recommendations EXCEPT these changes." These override the case files where they differ.

1. **Internships** stay out of `experience_years`. Store `internship_months` separately and count it for fresher and 0–2 year jobs: **≥ 6 months of internships meets a "0–1 year" or "fresher" requirement**. Both are shown on Profile and editable.
2. **"Familiar with / basic / exposure to X":** weight **0.5** in matching (core skills 1.0). Marked "familiar" on Profile, where the user can promote or remove it.
3. **Over-qualified:** don't hide. **−10 points per year over `exp_max`, at most −30.** Hide only when **3 or more years over** `exp_max`. (Replaces matcher H20.)
4. **Expired postings:** stay visible with a warning badge, **"Run agent" disabled** (tooltip "This job is closed"). **Autopilot must never pick them.** (Replaces extractor J14.)

**Remaining end-of-file questions:** use the recommendations, except any that affects sending email, privacy, or what recruiters see. Those are listed for the owner in `open-questions.md`.

## Recommendations accepted

- Year-only ranges ("2021–2023") count 24 months.
- Two-column PDFs may return "partial, please check".
- `pdf-parse` fallback is Node only.
- Seniority caps V1–V6 as proposed.
- Skill-list adjustments K7 (single skill capped at 40) and K8 (denominator capped at 10) kept.
- A job with no skills gets 30 of 60.
- A robots.txt-disallowed link is not fetched; show the form.
- URL safety rules U1–U8 are mandatory.

## Risk decisions

- Remove the atomix/ui component and build our own hold-to-confirm; `THIRD_PARTY_NOTICES.md` lists every third-party UI source with its licence.
- Form-control boundaries must meet WCAG 3:1, even though DESIGN.md's border colour doesn't. Everything else stays.
- Find the cause of the Lighthouse drop and get the landing page back to ≥ 90.
- Add a Playwright smoke test (login → Today → configure save → activity) and run it before each commit.

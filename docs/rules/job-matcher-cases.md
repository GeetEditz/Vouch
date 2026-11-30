# RulesJobMatcher: cases

**For your review. No engine code is written yet.**

**Contract:** `match(profile, job) → { eligible, excludedBy?, score 0–100, matchedSkills[], reason, matched[] }`.

**Base score:** 60% skill overlap + 25% title match + 15% recency. **Safe default:** missing data is neutral, never a reason to exclude.

## Hard filters

| ID | Case | Outcome |
| --- | --- | --- |
| H1 | Company blocked by name or domain | Excluded |
| H2 | Job closed | Excluded |
| H3 | Job location among preferred | Eligible |
| H4 | Job elsewhere, not remote | Excluded |
| H5 | Job remote and user wants remote | Eligible, whatever the city |
| H6 | Job remote, user doesn't want remote, city not preferred | Excluded |
| H7 | "Pan India", "Anywhere in India" | Eligible for any Indian preference |
| H8 | "Remote (India only)" and user in India | Eligible |
| H9 | "Remote (US only)" or another country's remote | Excluded |
| H10 | "Hybrid – Pune" | Treated as Pune, not remote |
| H11 | "Multiple locations" with no cities named | Eligible (unknown is neutral) |
| H12 | Several cities, one preferred | Eligible |
| H13 | No location at all | Eligible |
| H14 | City aliases (Bangalore/Bengaluru, Gurgaon/Gurugram, Bombay/Mumbai) | Same city |
| H15 | "NCR" or "Delhi NCR" vs Noida or Gurugram | Match |
| H16 | Navi Mumbai vs Mumbai | Match |
| H17 | User set no preferred locations | No location filter |
| H18 | Candidate years inside range, or within 1 year of either end | Eligible |
| H19 | Candidate more than 1 year below the minimum | Excluded |
| H20 | Candidate more than 1 year above the maximum | Excluded |
| H21 | Experience not stated | Eligible |
| H22 | "Fresher" or "0-1 yrs" | Range 0–1 |
| H23 | "5+ years" | Minimum 5, no maximum |
| H24 | Candidate years unknown | No experience filter |

## Skill overlap (60)

| ID | Case | Outcome |
| --- | --- | --- |
| K1 | 5 of 7 job skills matched | 5/7 × 60 |
| K2 | All matched | 60 |
| K3 | None matched | 0 |
| K4 | Job lists no skills | Read skills from the title and description; if still none, 30 (neutral), reason says so |
| K5 | Duplicate job skills (`React`, `ReactJS`) | Counted once |
| K6 | Aliases on either side | Normalised first |
| K7 | Job lists 1 skill and it matches | Capped at 40 (too little evidence) |
| K8 | Job lists 30 skills | Denominator capped at 10 |
| K9 | Candidate has no skills | 0, reason "Add skills to your profile" |
| K10 | Non-tech words in job skills | Ignored |

## Title (25)

| ID | Case | Outcome |
| --- | --- | --- |
| T1 | Title equals a target role | 25 |
| T2 | Same synonym group (full stack, fullstack, MERN, MEAN) | 25 |
| T3 | Frontend group (frontend, front end, UI developer, React developer) | 25 |
| T4 | Backend group (backend, back end, Node developer, API developer) | 25 |
| T5 | Generic group (software engineer, software developer, SDE, developer) vs a specific role | 12 |
| T6 | Partial token overlap | Proportional |
| T7 | Frontend target, backend title | 0, even though both contain "developer" |
| T8 | Noise: "Urgent hiring!!", "Hiring for SDE 2 \| Bangalore", "(Immediate joiners)", job codes, emoji | Stripped before matching |
| T9 | All caps or odd spacing | Normalised |
| T10 | No target roles set | Use the headline; if none, 12 (neutral) |
| T11 | Non-engineering title ("Sales Developer", "Business Developer") | 0 |
| T12 | "QA", "Data Engineer", "DevOps" vs a web target | 0 |

## Recency (15)

| ID | Case | Outcome |
| --- | --- | --- |
| R1 | Posted ≤ 3 days ago | 15 |
| R2 | 4–29 days | Linear to 0 |
| R3 | 30 days or older | 0 |
| R4 | No posted date | Use first-seen date |
| R5 | Posted date in the future | Treat as today |

## Seniority

The base formula has no seniority term, so a Principal role could score high for a 2-year candidate. **Proposed:** after the base score, cap it.

| ID | Case (candidate under 4 years) | Outcome |
| --- | --- | --- |
| V1 | Title has Lead, Principal, Staff, Architect, Manager, Head, Director | Cap 40 |
| V2 | SDE-3, SDE III, Engineer III | Cap 40 |
| V3 | "Senior" or "Sr." with no years stated | Cap 55 |
| V4 | "Senior" with a stated range that fits | No cap (the stated range wins) |
| V5 | Candidate 8+ years, title "Junior", "Intern", "Trainee" | Cap 40 |
| V6 | Intern roles for anyone with 2+ years | Cap 30 |
| V7 | SDE-1 / SDE-2 | No cap if the range fits |

## Output, ordering and robustness

| ID | Case | Outcome |
| --- | --- | --- |
| O1 | Reason | "Matches 5 of 7 skills · Title fits Full Stack · Posted 2 days ago" |
| O2 | Reason when capped | Adds "Senior role" |
| O3 | Equal scores | Newer first, then job id (stable) |
| O4 | Rounding | Nearest integer, clamped 0–100 |
| O5 | Same job from an ATS and an aggregator | The ATS copy is shown |
| O6 | Garbage or missing fields (fuzz) | Never throws |

## Questions for you

1. **Seniority caps (V1–V6)** are my proposal; your spec asks for low scores but gives no numbers.
2. **K7 and K8** adjust the pure ratio so short and very long skill lists don't distort scores. Keep or drop?
3. **K4:** is 30 of 60 right when a job lists no skills, or should such jobs sink?
4. **H20:** should over-qualified candidates be excluded, or only ranked lower?

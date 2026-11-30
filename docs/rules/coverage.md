# Coverage of `lib/rules`

Measured on 2026-11-30 with `pnpm test:coverage`.

| Measure | Result |
| --- | --- |
| Branches | 872 of 902 (96.7%), target 100% |
| Statements | 979 of 986 (99.3%) |
| Lines | 753 of 754 (99.9%) |
| Functions | 202 of 202 (100%) |

## The 30 branches not covered

**Fallbacks the type checker requires, which valid input can't reach** (`??` or a guard after something already guaranteed, because of `noUncheckedIndexedAccess`):
`extractor.ts:31`, `html.ts:39`, `html.ts:60`, `matcher.ts:231` (both sides of the date tie-break), `resume.ts:145`, `resume.ts:242`, `resume.ts:259`, `resume.ts:270`.

**Guards against input an earlier check already filters:**
`dates.ts:42`, `dates.ts:47`, `dates.ts:56`, `experience.ts:35`, `experience.ts:38`, `url-safety.ts:24`, `url-safety.ts:34` (an IPv4-mapped address is normalised to hex by `URL` before it reaches this line from a link).

**Reachable, not yet tested.** These are real gaps:

| Where | Case |
| --- | --- |
| `experience.ts:55-56` | Several figures with no word "experience" nearby |
| `extractor.ts:57`, `:61` | A page whose only heading or company name is generic |
| `jsonld.ts:28` | Structured data nested more than six levels |
| `matcher.ts:136` | A "familiar" skill outside the dictionary |
| `pdf-layout.ts:34` | A page where text crosses every possible column boundary |
| `resume.ts:179`, `:199` | "Company, Title" order; a bullet above a date line |
| `resume.ts:248-249`, `:258` | A degree line with no institution anywhere near it |
| `skills.ts:96` | A skill seen as familiar first and core later |

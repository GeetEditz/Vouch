# RulesResumeParser: cases

**For your review. No engine code is written yet.** Each row becomes at least one table-driven test.

**Contract:** `parse(pdfBytes) → { status, fields, missed[], matched[] }`. `status` is `ok`, `partial`, `no_text`, `unreadable` or `rejected`. Every field may be empty. The user always confirms in an editable form; nothing is saved to the profile unconfirmed.

**Safe default:** when unsure, leave the field empty and list it in `missed`.

## File and text

| ID | Input | Outcome |
| --- | --- | --- |
| F1 | Ordinary single-column PDF | `ok` |
| F2 | Word-exported PDF (ligatures `ﬁ ﬂ`, non-breaking spaces, smart quotes, `` bullets) | Normalise the characters, then `ok` |
| F3 | Two-column layout | Read by position, column by column. If columns can't be told apart, `partial` |
| F4 | Tables (skills grid, experience table) | Cells read left to right, row by row |
| F5 | Scanned or image-only (under 100 characters of text) | `no_text`: "We couldn't read text from this PDF. Fill the form in yourself." No OCR |
| F6 | Password-protected | `unreadable`: "Remove the password and upload again" |
| F7 | Corrupt or truncated | `unreadable` |
| F8 | Empty file | `rejected` |
| F9 | Not a PDF (renamed .docx, image) | `rejected` by magic bytes, not by extension |
| F10 | Over 5 MB | `rejected` before parsing |
| F11 | Very long (more than 10 pages or 50,000 characters) | Parse the first 50,000 characters, `partial` |
| F12 | Parser takes over 10 s | Stop, `unreadable` |
| F13 | Spaced-out heading text (`E X P E R I E N C E`) | Collapse before matching headings |
| F14 | Headers and footers repeated on each page | Drop lines that repeat on every page |
| F15 | Hyphenated words split across lines | Rejoin |
| F16 | Random bytes inside a valid header (fuzz) | Never throws |

## Name

| ID | Input | Outcome |
| --- | --- | --- |
| N1 | First line is the name | Use it |
| N2 | First line is "Resume", "Curriculum Vitae" or "CV" | Skip to the next line |
| N3 | First line is an email, phone or address | Skip it |
| N4 | ALL CAPS | Title-case (`AARAV SHARMA` → `Aarav Sharma`) |
| N5 | Name and title on one line (`Aarav Sharma \| Frontend Engineer`) | Split at the separator |
| N6 | Initials (`A. Sharma`, `K R Narayanan`) | Keep as written |
| N7 | Single name | Keep |
| N8 | Honorific (`Mr.`, `Ms.`, `Dr.`) | Drop the honorific |
| N9 | Non-English letters (Devanagari, accents) | Keep as written |
| N10 | No line looks like a name | Empty |

## Contact and links

| ID | Input | Outcome |
| --- | --- | --- |
| C1 | One email | Use it |
| C2 | Several emails | First in the header area; list the rest in `missed` |
| C3 | Email split by spaces or written `name [at] gmail.com` | Repair the first; leave obfuscated forms empty |
| C4 | `+91 98765 43210`, `+91-9876543210`, `09876543210`, `98765 43210`, `(+91) 98765-43210` | Normalise to `+91XXXXXXXXXX` |
| C5 | Several phones | First |
| C6 | A 10-digit roll number or ID | Not a phone unless it starts 6–9 or has a `+91` |
| C7 | Non-Indian number | Keep as written |
| C8 | `linkedin.com/in/x`, with or without `https://`, trailing slash or query | Normalise to a full https URL |
| C9 | `github.com/x` and repository links | Profile URL from the first; ignore deep repository paths |
| C10 | Portfolio domain | First other personal URL; ignore email domains, course and certificate hosts |
| C11 | Link only as a PDF annotation ("LinkedIn" text) | Read link annotations |

## Sections and headings

| ID | Input | Outcome |
| --- | --- | --- |
| S1 | Experience: "Experience", "Work Experience", "Professional Experience", "Employment History", "Professional Journey", "Career", "Work" | Experience |
| S2 | Skills: "Skills", "Technical Skills", "Tech Stack", "Core Competencies", "Technologies", "Tools" | Skills |
| S3 | Education: "Education", "Academics", "Academic Background", "Qualifications" | Education |
| S4 | "Internships", "Training" | Internship entries |
| S5 | "Projects", "Certifications", "Achievements", "Summary", "Declaration" | Recognised so they end the previous section; not parsed into work history |
| S6 | Heading with trailing colon, caps or an underline of dashes | Same heading |
| S7 | Heading and content on one line (`Skills: React, Node`) | Section starts on that line |
| S8 | Sections in any order | Order doesn't matter |
| S9 | No headings at all | Skills from the whole text; work history empty; `partial` |
| S10 | A section is missing | Its field is empty |
| S11 | Unknown heading | Ends the current section; logged to `rules_misses` |

## Skills

| ID | Input | Outcome |
| --- | --- | --- |
| K1 | `ReactJS`, `react.js`, `REACT` | `react`, once |
| K2 | `Node`, `NodeJS`, `Node.js` | `node.js` |
| K3 | `JS`, `TS`, `Postgres`, `k8s`, `Tailwind` | Their canonical names |
| K4 | Skills in sentences ("worked with React and Node") | Both found |
| K5 | Lists with commas, pipes, bullets, slashes (`HTML/CSS`) | Split correctly |
| K6 | `Java` vs `JavaScript` | Never confused |
| K7 | `C`, `C++`, `C#` | Three distinct skills |
| K8 | `C` as a grade, initial or list label ("Grade: C", "Section C") | Counted only inside a skills section or beside another language |
| K9 | `R` ("R&D", "R. Kumar") | Only as a standalone item in a skills list |
| K10 | `Go` ("go to market", "Go-getter") | Only `Golang`, or `Go` as a list item in a skills section |
| K11 | `Swift` as a name or in "SWIFT payments" | Only in a skills list with other languages or iOS terms |
| K12 | `Spring`, `Express`, `Rust`, `Dart`, `Chef`, `Puppet` in prose | Only in a skills list or next to a tech term |
| K13 | `.NET`, `ASP.NET`, `Next.js`, `Vue 3`, `Python 3.11` | Punctuation and versions handled |
| K14 | Negated or aspirational ("no experience in Java", "keen to learn Rust") | Not counted |
| K15 | "Familiar with", "basics of" | Counted (the user can remove it) |
| K16 | More than 60 skills | Keep the 60 mentioned most |
| K17 | A skill not in the dictionary, listed under Skills | Not added; logged to `rules_misses` |
| K18 | Soft skills ("communication", "leadership") | Ignored |

## Dates and experience

| ID | Input | Outcome |
| --- | --- | --- |
| D1 | `Jan 2022 – Present`, `January 2022 - present` | Parsed |
| D2 | `Jan'22`, `Jan ’22`, `Jan-22` | 2022 |
| D3 | `01/2022`, `06/2022 - 03/2024`, `2022/06` | Parsed |
| D4 | `2021-2023` (years only) | Mid-year to mid-year (24 months) |
| D5 | `Present`, `Current`, `Till date`, `Till now`, `Now`, `Ongoing` | Today |
| D6 | Separators `-`, `–`, `—`, `to`, `until` | All accepted |
| D7 | Overlapping jobs | Merge intervals; never double-count |
| D8 | Gaps | Not counted |
| D9 | Internship ("Intern" in title or an Internships section) | Totalled separately; excluded from experience years |
| D10 | Fresher: no jobs, or internships only | 0 years |
| D11 | End before start, or a future start | Ignore that range; add to `missed` |
| D12 | Date before 1980 or after next year | Ignore |
| D13 | Education dates inside Education | Never counted as work |
| D14 | Ambiguous `03/04/2022` | Ignore day-level precision: month = first part |
| D15 | One role with only a start month | Counted to today only if marked current; else 1 month |
| D16 | No parsable ranges but "3.5+ years of experience" | 3.5 |
| D17 | Stated years disagree with computed by more than 1 year | Use computed; flag in `missed` |
| D18 | "5 years old project", "2 years bond" | Not experience |
| D19 | Neither ranges nor a statement | Empty (not 0) |

## Work history, education, headline

| ID | Input | Outcome |
| --- | --- | --- |
| W1 | `Title at Company`, `Company – Title`, `Title, Company` | Split; the part matching role words is the title |
| W2 | Can't tell title from company | Put the line in title, leave company empty |
| W3 | Several roles at one company | Separate entries |
| W4 | Freelance / self-employed | Company "Freelance" |
| W5 | Degree line (B.Tech, BE, BCA, MCA, MSc, MBA, diploma, 12th) | Degree, school, year |
| W6 | CGPA or percentage on the line | Dropped |
| W7 | Headline line under the name | Use it |
| W8 | No headline | Title of the current or latest job; else empty |

## Questions for you

1. **D4:** is mid-year to mid-year right for year-only ranges? The alternative (Jan to Dec) inflates experience.
2. **D9:** should internships count at all for people with under 1 year of full-time work?
3. **K15:** count "familiar with" skills, or leave them out?
4. **F3:** two-column PDFs are the weakest point of rule-based parsing. Is "partial, please check" acceptable?
5. The spec says `unpdf` with `pdf-parse` as fallback. `pdf-parse` doesn't run on edge runtimes; I would use it only in Node.

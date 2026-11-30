# Match calibration

60 real public postings, taken from the local database on 2026-11-30, against three fictional candidates. **The labels are my judgement, not yours: please correct any you disagree with.** I wrote them before computing any score.

- **fresher:** 0 years, 6 months of internships; JavaScript, React, Java, Python; wants Software Engineer or Frontend Developer in Bengaluru, Hyderabad or Pune.
- **fullstack:** 2 years; React, Node.js, TypeScript, PostgreSQL, AWS; wants Full Stack Developer or Software Engineer in Bengaluru or Hyderabad.
- **backend:** 5 years; Java, Go, Python, Kubernetes, Kafka; wants Backend Engineer or Software Engineer in Bengaluru or Pune.

## Result

Agreement went from **158/180 (87.8%)** to **164/180 (91.1%)**. The overall figure is flattered by the many easy "bad" pairs; the per-class rows are the ones to read.

### Before

| Labelled | Scored good (≥70) | Scored ok (50–69) | Scored bad (<50) | Right |
| --- | --- | --- | --- | --- |
| good (13) | 1 | 8 | 4 | 8% |
| ok (11) | 0 | 3 | 8 | 27% |
| bad (156) | 1 | 1 | 154 | 99% |

### After

| Labelled | Scored good (≥70) | Scored ok (50–69) | Scored bad (<50) | Right |
| --- | --- | --- | --- | --- |
| good (13) | 9 | 4 | 0 | 69% |
| ok (11) | 2 | 6 | 3 | 55% |
| bad (156) | 0 | 7 | 149 | 96% |

## What changed

- Skills are scored against the posting's required list when it can be told apart from nice-to-haves, otherwise matched ÷ min(skills, 8). Core counts 1, familiar 0.5.
- A software title against a general target such as "Software Engineer" is worth 22 (was 12), and any role fit adds 15.
- An internship adds 8 for someone with under a year of full-time work.
- Off-role titles (test, support, security, data science, design and so on, unless asked for) and management titles can't reach "ok" or "good" on skills alone.
- Staff, principal and architect titles are capped below 8 years.
- Points above 80 are compressed so strong matches don't all read 100. Over-experience penalties still take their full 10 per year.

## What it still gets wrong

- **Only 9 of 13 good matches score 70 or more.** The rest land in "ok", mostly postings listing many skills where the candidate has few of them.
- **Long required lists are too easy.** With a cap of 8, matching 8 of 34 scores as full marks (posting 22).
- **"Software Engineer" in the title carries a lot of weight.** Front-end, iOS and network roles with one matching skill can reach 50–59.
- **Required lists are read from free text** and sometimes pick up too little.
- The set has few "good" and "ok" pairs (24 of 180), so one posting moves those percentages a lot. The weights were chosen on this same set, so expect somewhat worse on new postings.

## Every pair

Each cell is label / score, ✗ where they disagree, then my reason. "out" means excluded by location or experience.

| # | Posting | fresher | fullstack | backend |
| --- | --- | --- | --- | --- |
| 1 | Rubrik Job Board: Software Engineer (UI) - Winter Intern | good / 84 — UI internship, stack matches | bad / 30 — internship | bad / 30 — internship |
| 2 | Atlan: AI Native Builder - Frontend | ok / 68 — open front-end role, partial stack | good / 80 — front-end with React and TypeScript | bad / 50 ✗ — front-end, not backend |
| 3 | Toast: Senior Software Engineer, Full Stack | bad / out — Chennai, outside locations | bad / out — Chennai, outside locations | bad / out — Chennai, outside locations |
| 4 | Everpure: Member of Technical Staff, Backend Engineering (Go, Kubernetes) - Portworx Enterprise | bad / out — needs 8+ years | bad / out — needs 8+ years | bad / out — needs 3 more years |
| 5 | Zapier: Sr. Manager, Analytics & Strategy | bad / out — analytics manager | bad / out — analytics manager | bad / 13 — analytics manager |
| 6 | Mindtickle: Specialist, Information Security and Privacy | bad / out — information security, not development | bad / 28 — information security, not development | bad / 28 — information security, not development |
| 7 | HighRadius: Agent Developer Test III | bad / 36 — test automation level III | bad / 36 — test automation level III | bad / out — test automation level III |
| 8 | Poncho Hospitality Pvt. Ltd.: iOS Developer | bad / out — iOS, different stack | bad / 58 ✗ — iOS, different stack | bad / 48 — iOS, different stack |
| 9 | Meesho: Assistant Program Manager – Customer Experience & Automation (Kirana Club) | bad / out — programme management | bad / 13 — programme management | bad / 13 — programme management |
| 10 | Rubrik Job Board: Senior Software Engineer - CPD | bad / out — needs 8+ years | bad / out — needs 8+ years | bad / out — needs 3 more years |
| 11 | FamPay: Security Engineer Intern | ok / 47 ✗ — engineering internship, some overlap | bad / 22 — security internship | bad / 30 — internship |
| 12 | Rubrik Job Board: Software Engineer - UI Test | bad / out — test role needing 5-8 years | bad / out — test role needing 5-8 years | bad / 43 — test role needing 5-8 years |
| 13 | DataU Technologies: Software Developer (Full Stack) | bad / out — Nagpur, outside locations | bad / out — Nagpur, outside locations | bad / out — Nagpur, outside locations |
| 14 | Meesho: Engineering Manager -Backend | bad / out — engineering manager | bad / 40 — engineering manager | bad / 40 — engineering manager |
| 15 | Sarvam AI: Data Scientist - Evaluations, Chanakya | bad / out — data science | bad / 13 — data science | bad / 21 — data science |
| 16 | HighRadius: Associate Architect - Site Reliability | bad / out — SRE architect, 9-12 years | bad / out — SRE architect, 9-12 years | bad / out — SRE architect, 9-12 years |
| 17 | Everpure: SDET, Portworx | bad / out — SDET needing 8+ years | bad / out — SDET needing 8+ years | bad / out — SDET needing 8+ years |
| 18 | Everpure: Lead Developer, Portworx Backup | bad / out — lead needing 10+ years | bad / out — lead needing 10+ years | bad / out — lead needing 10+ years |
| 19 | SigNoz: Growth Engineer, Open Source | bad / out — developer relations and growth | bad / 36 — developer relations and growth | bad / 49 — developer relations and growth |
| 20 | Composio: Product Ops Intern | bad / 21 — product operations | bad / 13 — product operations | bad / 13 — product operations |
| 21 | Paytm: Collection Manager - Team Lead - Lending Collections ( Frontend) | bad / out — loan collections, not software | bad / out — loan collections, not software | bad / out — loan collections, not software |
| 22 | NxtWave Disruptive Technologies Private Limited: Full Stack Developer - 2 | bad / out — needs 3+ years | ok / 96 ✗ — stack matches, one year short | bad / out — Hyderabad, outside locations |
| 23 | Agoda: Staff Software Engineer - BackEnd (Level 4) / Gurugram, IND | bad / out — Gurugram, outside locations | bad / out — Gurugram, outside locations | bad / out — Gurugram, outside locations |
| 24 | Zeta: Director – Enterprise Applications, Integration, AI & IT Infrastructure | bad / out — director | bad / out — director | bad / out — director |
| 25 | HighRadius: Site Reliability Engineer | bad / out — SRE, 7+ years, Hyderabad | bad / out — SRE, 7+ years, Hyderabad | bad / out — SRE, 7+ years, Hyderabad |
| 26 | Keka: Senior SDET | bad / out — senior test role | bad / out — senior test role | bad / 28 — senior test role |
| 27 | Hevo Data: Engineering Manager | bad / out — engineering manager | bad / out — engineering manager | bad / out — engineering manager |
| 28 | Mindtickle: Senior Product Designer | bad / out — product design | bad / out — product design | bad / 13 — product design |
| 29 | FamPay: Backend Engineering Intern | ok / 78 ✗ — backend internship, partial stack | bad / 30 — internship | bad / 30 — internship |
| 30 | Keka: Visual / UI Designer | bad / out — visual design | bad / 13 — visual design | bad / 13 — visual design |
| 31 | Agoda: Lead Software Engineer (Level 5) / BackEnd (Gurugram based) | bad / out — Gurugram, outside locations | bad / out — Gurugram, outside locations | bad / out — Gurugram, outside locations |
| 32 | Stripe: Software Engineer, Stripe Data Pipeline | bad / out — needs 7+ years | bad / out — needs 7+ years | ok / out ✗ — backend, two years short |
| 33 | Samsara: Staff Software Engineer - Platform and Infrastructure | bad / out — staff level, 12+ years | bad / out — staff level, 12+ years | bad / 55 ✗ — staff level, 12+ years |
| 34 | Everpure: Member of Technical Staff- Quality Engineer | bad / out — quality engineer, 8+ years | bad / out — quality engineer, 8+ years | bad / out — quality engineer, 8+ years |
| 35 | Paytm: Product Management - Product Manager II - Travel | bad / out — product management | bad / 13 — product management | bad / 13 — product management |
| 36 | Rubrik Job Board: Software Engineer | ok / 53 — general engineering role, little overlap | ok / 53 — general engineering role, partial stack | good / 61 ✗ — systems backend in Go |
| 37 | Rubrik Job Board: Software Engineer (CPD) - Winter Intern | good / 75 — internship in Java and Python | bad / 30 — internship | bad / 30 — internship |
| 38 | Okta: Principal UI Software Engineer | bad / out — principal level, 13+ years | bad / out — principal level, 13+ years | bad / out — principal level, 13+ years |
| 39 | Everpure: Member of Technical Staff, Portworx - Backend (Go, Kubernetes) | bad / out — needs 3+ years | bad / 40 — Go and Kubernetes, not their stack | good / 55 ✗ — Go backend, Kubernetes |
| 40 | Rubrik Job Board: Senior AI Engineer - Enterprise Agentic Systems | bad / out — senior AI, 8+ years | bad / out — senior AI, 8+ years | bad / out — senior AI, 8+ years |
| 41 | Everpure: Senior Security Operations Engineer | bad / out — security operations | bad / out — security operations | bad / out — security operations |
| 42 | DeepHealth: Quality Assurance Principal | bad / out — quality principal | bad / out — quality principal | bad / out — quality principal |
| 43 | Hevo Data: Staff Software Engineer | bad / out — staff level | bad / out — staff level | bad / out — needs 3 more years |
| 44 | Samsara: Business Technology Engineer II | bad / 50 ✗ — network engineering | bad / 58 ✗ — network engineering | bad / 38 — network engineering |
| 45 | Hevo Data: Associate Software Development Engineer (SDE) Intern | good / 84 — SDE internship, matching stack | bad / 30 — internship | bad / out — internship |
| 46 | Razorpay Software Private Limited: Frontend Engineer | good / 70 — entry front-end, internships count | good / 76 — front-end, matching stack | bad / 59 ✗ — front-end |
| 47 | Meesho: Software Engineer I - Backend (Kirana Club) | good / 65 ✗ — SDE I, matching stack | good / 73 — SDE I, matching stack | ok / 68 — junior level for them |
| 48 | Okta: Senior Data Analyst (Auth0) | bad / out — data analyst | bad / out — data analyst | bad / 28 — data analyst |
| 49 | Everpure: Member of Technical Staff, Platform Architect | bad / out — architect, 15+ years | bad / out — architect, 15+ years | bad / out — architect, 15+ years |
| 50 | Toast: Staff Software Engineer | bad / out — staff level, 9-13 years | bad / out — staff level, 9-13 years | bad / out — staff level, 9-13 years |
| 51 | MongoDB: Application Engineer | bad / out — needs 4+ years | bad / out — two years short, partial stack | good / 59 ✗ — Java application engineer |
| 52 | DataU Technologies: Front End Developer | bad / out — Nagpur, outside locations | bad / out — Nagpur, outside locations | bad / out — Nagpur, outside locations |
| 53 | Everpure: Senior Analyst - Data & Analytics | bad / out — senior analyst | bad / out — senior analyst | bad / out — senior analyst |
| 54 | Rubrik Job Board: Software Engineer - Cloud Native Protection | bad / out — needs 2+ years | ok / 50 — meets years, partial stack | good / 77 — backend, strong stack match |
| 55 | Mindtickle: Lead Design Engineer | bad / out — design, 8+ years | bad / out — design, 8+ years | bad / out — design, 8+ years |
| 56 | Mindtickle: Customer Success Engineer - II | bad / 36 — customer support engineering | bad / out — customer support engineering | bad / 49 — customer support engineering |
| 57 | Poncho Hospitality Pvt. Ltd.: Front-end Engineer/Web Developer (SDE 1 & 2) | ok / out ✗ — front-end SDE 1, asks 2 years | good / 87 — front-end SDE, matching stack | bad / 58 ✗ — front-end |
| 58 | SigNoz: Staff Backend Engineer - Core | bad / out — staff level | bad / out — staff level | ok / 55 — staff title but Go backend at 5 years |
| 59 | Rubrik Job Board: Senior AI Engineer - Enterprise Agentic Systems | bad / out — senior AI, 8+ years | bad / out — senior AI, 8+ years | bad / out — senior AI, 8+ years |
| 60 | MongoDB: Cloud Operations Engineer | bad / out — cloud operations, 8+ years | bad / out — cloud operations, 8+ years | bad / out — cloud operations, 8+ years |

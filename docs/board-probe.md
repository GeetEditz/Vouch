# Keka, Recruitee and Freshteam probe (2026-11-30)

Requests were sent one at a time as `VouchBot/1.0`.

| Request | Status | Start of response |
| --- | --- | --- |
| GET https://hr.keka.com/careers/api/jobs/default/active | 200 JSON | `[{"id":148175,"title":"Senior Customer Success Manager",…` |
| GET https://keka.keka.com/careers/api/jobs/default/active | 302 to /careers/Content/TenantNotFound.html | empty |
| GET https://box8.recruitee.com/api/offers/ | 200 JSON | `{"offers":[{"on_site":true,"position":13,"experience_code":"mid_level",…` |
| GET https://deephealth.recruitee.com/api/offers/ | 200 JSON | `{"offers":[{"locations_question_required":true,"careers_url":…` |
| GET https://bunq.recruitee.com/api/offers/ | 200 JSON | `{"offers":[{"on_site":false,"position":1663,…` |
| GET https://indusnet.freshteam.com/jobs | 200 HTML | 116 job links; detail pages carry JSON-LD `JobPosting` |
| GET https://nxtwave.freshteam.com/jobs | 200 HTML | 22 job links; detail pages carry JSON-LD |
| GET https://anblicks-talent.freshteam.com/jobs | 200 HTML | 160 job links; the sampled detail page had no JSON-LD |

Freshteam `robots.txt` allows `/jobs` and disallows everything else.

## Findings

- The adapters were right. The first candidate list was guessed from company names: a Keka name that isn't a tenant redirects to "tenant not found", and the Recruitee names returned 404.
- Freshteam also counted zero because the check never opened job pages, which is where titles and places are.
- Zoho and Freshteam read HTML without checking `robots.txt`. The shared HTTP client now checks it for every HTML page.
- Added to the catalogue: freshteam `datautechnologies`, freshteam `ecsme`, freshteam `indusnet`, freshteam `nxtwave`, freshteam `remotestar-team`, freshteam `sequoiaat`, freshteam `smartxtech`, freshteam `stratus`, keka `hr`, recruitee `box8`, recruitee `deephealth`.
- No India tech job was found in the sample for freshteam `anblicks-talent` and `netsolutions-talent`.

/**
 * Checks candidate job boards against the live public APIs and writes the ones that
 * currently list India tech jobs. Polite by construction: it uses the ingest HTTP client.
 *
 *   node scripts/verify-boards.ts scripts/board-candidates.txt out.json
 */
import { readFileSync, writeFileSync } from "node:fs";

import { createHttp } from "../supabase/functions/_shared/ingest/http.ts";
import { SOURCES } from "../supabase/functions/_shared/sources/index.ts";
import { isRelevantLocation, isTechRole, normaliseJob } from "../supabase/functions/_shared/sources/normalise.ts";
import type { Provider } from "../supabase/functions/_shared/sources/types.ts";

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("usage: verify-boards.ts <candidates> <out.json>");

// One line per candidate: provider|slug|Company name
const candidates = readFileSync(input, "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"))
  .map((line) => line.split("|") as [Provider, string, string]);

const http = createHttp({ userAgent: "VouchBot/1.0 (board verification)" });
const verified: { provider: Provider; board: string; company: string; jobs: number }[] = [];
const byProvider = Map.groupBy(candidates, ([provider]) => provider);

// Providers run side by side; within one, requests are sequential and rate limited.
await Promise.all(
  [...byProvider].map(async ([provider, list]) => {
    const source = SOURCES[provider];
    if (!source) return;
    for (const [, board, company] of list) {
      // Freshteam and Zoho only name a job's details on its page, so a few are read.
      let details = 8;
      try {
        const raw = await source.fetch(
          { board, region: "", companyName: company },
          { http, isKnown: () => false, takeDetail: () => details-- > 0, markPartial: () => undefined },
        );
        const jobs = raw
          .filter((job) => job.title && job.company)
          .map(normaliseJob)
          .filter((job) => isRelevantLocation(job.locations, job.remote) && isTechRole(job.title, job.skills));
        // Only boards with a job in India itself; "remote" alone isn't enough to seed.
        const inIndia = jobs.filter((job) => job.locations.length && isRelevantLocation(job.locations, false));
        if (inIndia.length) verified.push({ provider, board, company, jobs: inIndia.length });
        process.stdout.write(`${provider} ${board}: ${inIndia.length}/${raw.length}\n`);
      } catch (error) {
        process.stdout.write(`${provider} ${board}: ${error instanceof Error ? error.message : "failed"}\n`);
      }
    }
  }),
);

verified.sort((a, b) => a.provider.localeCompare(b.provider) || a.board.localeCompare(b.board));
writeFileSync(output, JSON.stringify(verified, null, 1));
process.stdout.write(`verified ${verified.length} of ${candidates.length}\n`);

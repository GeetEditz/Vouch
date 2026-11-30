"use server";

import { createHash } from "node:crypto";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { trackServer } from "@/lib/analytics/server";
import { publicEnv } from "@/lib/env";
import { defaultDeps, fetchPage } from "@/lib/jobs/fetch-page";
import { readJobLink, type LinkRead } from "@/lib/jobs/read-link";
import { saveUserJob } from "@/lib/jobs/save-user-job";
import { authorise } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import { assertPublicUrl, stripTracking } from "@/lib/rules/url-safety";
import { createHttp } from "@/supabase/functions/_shared/ingest/http";
import { VERIFY_TIMEOUT_MS } from "@/supabase/functions/_shared/jobs/verify";

type Failed = Extract<ActionResult, { ok: false }>;

export async function readLink(url: string): Promise<{ ok: true; read: LinkRead } | Failed> {
  const input = z.string().trim().min(1).max(2000).safeParse(url);
  if (!input.success) return { ok: false, error: "Paste a job link." };
  const auth = await authorise("extract");
  if (!auth.ok) return auth;

  const deps = defaultDeps(publicEnv.appUrl);
  const read = await readJobLink(input.data, {
    http: createHttp({ userAgent: deps.userAgent, timeoutMs: VERIFY_TIMEOUT_MS }),
    page: (target) => fetchPage(target, deps),
  });
  const host = (() => {
    try {
      return new URL(read.url).hostname.replace(/^www\./, "");
    } catch {
      return "invalid";
    }
  })();
  // The site only: a job link's query can carry tokens.
  trackServer(auth.user.id, "job_link_pasted", { source_detected: host, extract_success: read.status === "ok" });
  return { ok: true, read };
}

const job = z.object({
  url: z.string().trim().max(2000),
  title: z.string().trim().min(1, "Add the job title.").max(200),
  company: z.string().trim().min(1, "Add the company.").max(120),
  location: z.string().trim().max(300),
  description: z.string().max(20_000),
});

export async function saveJobFromLink(input: z.input<typeof job>): Promise<{ ok: true; jobId: string } | Failed> {
  const parsed = job.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the details." };
  const link = assertPublicUrl(parsed.data.url);
  if (!link.ok) return { ok: false, error: link.reason };

  const auth = await authorise("extract");
  if (!auth.ok) return auth;
  const url = stripTracking(link.url);
  const saved = await saveUserJob(auth.user.id, {
    ...parsed.data,
    url,
    externalId: `${auth.user.id}:${createHash("sha256").update(url).digest("hex").slice(0, 32)}`,
  });
  if (!saved) return { ok: false, error: "Couldn’t save that job. Try again." };
  revalidatePath("/", "layout");
  return { ok: true, jobId: saved.jobId };
}

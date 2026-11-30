/** verifyJobLive for each provider, and what Autopilot and the sender do with the answer. */
import { describe, expect, it } from "vitest";

import { createHttp, HttpError } from "@/supabase/functions/_shared/ingest/http";
import { beforeSend, checkJob, pickLiveJobs } from "@/supabase/functions/_shared/jobs/live";
import { pageViaHttp } from "@/supabase/functions/_shared/jobs/page";
import { verifyJobLive, type Liveness, type PageCheck, type VerifiableJob, type VerifyDeps } from "@/supabase/functions/_shared/jobs/verify";

const NOW = Date.parse("2026-11-30T12:00:00Z");

const job = (source: string, over: Partial<VerifiableJob> = {}): VerifiableJob => ({
  id: "id-1",
  source,
  externalId: "7",
  url: "https://jobs.example.com/7",
  board: { board: "acme", region: "", companyName: "Acme" },
  expiresAt: null,
  isDemo: false,
  ...over,
});

/** A route is a body, or a status code to fail with. */
function deps(routes: Record<string, unknown>, page: PageCheck = { kind: "unknown" }): VerifyDeps {
  const get = async (url: string) => {
    const key = Object.keys(routes).find((route) => url.includes(route));
    const value = key === undefined ? 404 : routes[key];
    if (typeof value === "number") throw new HttpError(value, url);
    return value;
  };
  return { http: { json: get, text: async (url) => String(await get(url)) }, page: async () => page, now: () => NOW };
}

const ok = (html: string): PageCheck => ({ kind: "ok", html, url: "https://jobs.example.com/7" });
const posting = (validThrough: string) => `<script type="application/ld+json">{"@type":"JobPosting","title":"SDE","validThrough":"${validThrough}"}</script>`;
const recruiteeOffer = { id: 7, title: "SDE", careers_url: "https://acme.recruitee.com/o/7" };
const zohoPage = (id: string) => `<input id="jobs" value="${JSON.stringify([{ id, Posting_Title: "SDE" }]).replace(/"/g, "&quot;")}">`;

describe("verifyJobLive", () => {
  const cases: [string, VerifiableJob, VerifyDeps, Liveness][] = [
    ["greenhouse open", job("greenhouse"), deps({ "boards/acme/jobs/7": { id: 7 } }), "live"],
    ["greenhouse gone", job("greenhouse"), deps({}), "closed"],
    ["greenhouse error", job("greenhouse"), deps({ greenhouse: 503 }), "unknown"],
    ["lever open", job("lever"), deps({ "postings/acme/7": { id: "7" } }), "live"],
    ["lever gone", job("lever"), deps({}), "closed"],
    ["lever odd body", job("lever"), deps({ "postings/acme/7": {} }), "unknown"],
    ["ashby listed", job("ashby"), deps({ ashby: { jobs: [{ id: "7", title: "SDE", jobUrl: "https://x.example" }] } }), "live"],
    ["ashby delisted", job("ashby"), deps({ ashby: { jobs: [{ id: "7", title: "SDE", jobUrl: "https://x.example", isListed: false }] } }), "closed"],
    ["ashby shape changed", job("ashby"), deps({ ashby: { other: 1 } }), "unknown"],
    ["recruitee listed", job("recruitee", { externalId: "acme:7" }), deps({ recruitee: { offers: [recruiteeOffer] } }), "live"],
    ["recruitee partly unreadable", job("recruitee", { externalId: "acme:9" }), deps({ recruitee: { offers: [recruiteeOffer, { id: 8 }] } }), "unknown"],
    ["keka removed", job("keka", { externalId: "acme:7" }), deps({ "jobs/default/active": [] }), "closed"],
    ["keka blocked", job("keka", { externalId: "acme:7" }), deps({ keka: 403 }), "unknown"],
    ["zoho listed", job("zoho", { externalId: "acme:7" }), deps({ Careers: zohoPage("7") }), "live"],
    ["zoho removed", job("zoho", { externalId: "acme:7" }), deps({ Careers: zohoPage("8") }), "closed"],
    ["instahyre open", job("instahyre", { board: null }), deps({}, ok("<h1>SDE</h1>")), "live"],
    ["instahyre stopped", job("instahyre", { board: null }), deps({}, ok("<p>This job is no longer accepting applications</p>")), "closed"],
    ["instahyre 404", job("instahyre", { board: null }), deps({}, { kind: "gone" }), "closed"],
    ["freshteam page", job("freshteam"), deps({}, ok("<h1>SDE</h1>")), "live"],
    ["pasted page expired", job("jsonld", { board: null }), deps({}, ok(posting("2026-11-01"))), "closed"],
    ["pasted page current", job("jsonld", { board: null }), deps({}, ok(posting("2026-12-31"))), "live"],
    ["pasted page unreachable", job("manual", { board: null }), deps({}), "unknown"],
    ["no link", job("manual", { board: null, url: null }), deps({}), "unknown"],
    ["past expiry", job("greenhouse", { expiresAt: "2026-11-29T00:00:00Z" }), deps({ greenhouse: { id: 7 } }), "closed"],
    ["demo sample", job("greenhouse", { isDemo: true }), deps({}), "live"],
  ];

  it.each(cases)("%s", async (_name, target, using, want) => {
    expect(await verifyJobLive(target, using)).toBe(want);
  });

  it("gives up as unknown after the timeout", async () => {
    const never = { json: () => new Promise<never>(() => undefined), text: () => new Promise<never>(() => undefined) };
    expect(await verifyJobLive(job("greenhouse"), { ...deps({}), http: never, timeoutMs: 5 })).toBe("unknown");
  });

  it("reads a page for the worker only where robots.txt allows", async () => {
    const calls: string[] = [];
    const http = createHttp({
      userAgent: "VouchBot/1.0",
      sleep: async () => undefined,
      fetch: (async (url: string) => {
        calls.push(url);
        if (url.endsWith("robots.txt")) return new Response("User-agent: *\nAllow: /jobs\nDisallow: /");
        return new Response("<h1>SDE</h1>", { status: url.endsWith("/gone") ? 410 : 200 });
      }) as typeof fetch,
    });
    const page = pageViaHttp(http);
    expect((await page("https://a.example/private/1")).kind).toBe("unknown");
    expect((await page("https://a.example/jobs/gone")).kind).toBe("gone");
    expect((await page("https://a.example/jobs/1")).kind).toBe("ok");
    expect(calls).not.toContain("https://a.example/private/1");
    expect(calls.filter((url) => url.endsWith("robots.txt"))).toHaveLength(1);
  });
});

function store() {
  const log: string[] = [];
  return {
    log,
    markLive: async (id: string) => void log.push(`live ${id}`),
    markClosed: async (id: string) => void log.push(`closed ${id}`),
    cancelRun: async (id: string) => void log.push(`cancel ${id}`),
  };
}

const answers = (by: Record<string, Liveness>) => async (target: VerifiableJob) => by[target.id]!;
const named = (id: string, over: Partial<VerifiableJob> = {}) => job("greenhouse", { id, ...over });

describe("acting on the answer", () => {
  it("records live and closed, and nothing for unknown", async () => {
    const s = store();
    for (const status of ["live", "closed", "unknown"] as const) {
      await checkJob(named(status), answers({ live: "live", closed: "closed", unknown: "unknown" }), s);
    }
    expect(s.log).toEqual(["live live", "closed closed"]);
  });

  it("Autopilot skips closed and unconfirmed jobs and takes the next best", async () => {
    const s = store();
    const picked = await pickLiveJobs(
      ["a", "b", "c", "d", "e"].map((id) => named(id)),
      2,
      answers({ a: "closed", b: "unknown", c: "live", d: "live", e: "live" }),
      s,
    );
    expect(picked.map((p) => p.id)).toEqual(["c", "d"]);
    expect(s.log).toEqual(["closed a", "live c", "live d"]);
  });

  const at = (hoursAgo: number) => new Date(NOW - hoursAgo * 3_600_000).toISOString();
  const send = (verifiedAt: string | null, status: Liveness, target = named("j")) => {
    const s = store();
    return beforeSend({ runId: "r1", job: target, verifiedAt }, new Date(NOW), answers({ j: status }), s).then((result) => [result, ...s.log]);
  };

  it("sends without checking again within 12 hours", async () => {
    expect(await send(at(11), "closed")).toEqual(["send"]);
  });

  it("checks again after 12 hours, or when never checked", async () => {
    expect(await send(at(13), "live")).toEqual(["send", "live j"]);
    expect(await send(null, "unknown")).toEqual(["wait"]);
  });

  it("cancels the run's unsent mail when the job has closed", async () => {
    expect(await send(at(13), "closed")).toEqual(["cancelled", "closed j", "cancel r1"]);
    expect(await send(at(1), "closed", named("j", { expiresAt: at(2) }))).toEqual(["cancelled", "closed j", "cancel r1"]);
  });
});

/** Adapters against responses shaped like each board's real API (fictional content). */
import { describe, expect, it } from "vitest";

import { recognise } from "@/lib/ats/recognize";
import { createHttp, HttpError } from "@/supabase/functions/_shared/ingest/http";
import { cooldownHours, runIngest, type BoardRow, type IngestStore } from "@/supabase/functions/_shared/ingest/run";
import { SOURCES } from "@/supabase/functions/_shared/sources";
import { fingerprint, isRelevantLocation, isTechRole, normaliseJob } from "@/supabase/functions/_shared/sources/normalise";
import type { FetchContext, Http, Provider, RawJob } from "@/supabase/functions/_shared/sources/types";

const board = { board: "acme", region: "", companyName: "Acme" };

function fakeHttp(routes: Record<string, unknown>): Http & { calls: string[] } {
  const calls: string[] = [];
  const get = async (url: string) => {
    calls.push(url);
    const key = Object.keys(routes).find((route) => url.includes(route));
    if (key === undefined) throw new HttpError(404, url);
    return routes[key];
  };
  return { calls, json: get, text: async (url) => String(await get(url)) };
}

const context = (http: Http, known: string[] = [], budget = 10): FetchContext => {
  let left = budget;
  return { http, isKnown: (id) => known.includes(id), takeDetail: () => left-- > 0, markPartial: () => undefined };
};

const fetchWith = (provider: Provider, routes: Record<string, unknown>, ctx?: Partial<{ known: string[]; board: typeof board }>) =>
  SOURCES[provider]!.fetch(ctx?.board ?? board, context(fakeHttp(routes), ctx?.known));

const jsonLd = (title: string) =>
  `<script type="application/ld+json">{"@type":"JobPosting","title":"${title}","hiringOrganization":"Acme","jobLocation":{"address":{"addressLocality":"Pune"}},"description":"React and TypeScript"}</script>`;

describe("adapters", () => {
  const cases: [Provider, Record<string, unknown>, Partial<RawJob>][] = [
    [
      "greenhouse",
      { "jobs/11": { id: 11, title: "Backend Engineer", location: { name: "Bengaluru" }, content: "&lt;p&gt;Node.js&lt;/p&gt;", absolute_url: "https://boards.greenhouse.io/acme/jobs/11" }, "?content=false": { jobs: [{ id: 11, title: "Backend Engineer", company_name: "Acme", location: { name: "Bengaluru" }, absolute_url: "https://boards.greenhouse.io/acme/jobs/11", updated_at: "2026-11-01T00:00:00Z" }] } },
      { externalId: "11", title: "Backend Engineer", description: "Node.js", locations: ["Bengaluru"] },
    ],
    [
      "lever",
      { "api.lever.co": [{ id: "u1", text: "SDE 2", country: "IN", categories: { location: "tamil nadu", allLocations: ["tamil nadu"], commitment: "Full Time" }, workplaceType: "remote", descriptionPlain: "Java", lists: [{ text: "Must", content: "<li>Kafka</li>" }], salaryRange: { currency: "INR", interval: "per-year-salary", min: 1000000, max: 1500000 }, hostedUrl: "https://jobs.lever.co/acme/u1", createdAt: 1790000000000 }] },
      { externalId: "u1", title: "SDE 2", remote: true, salaryMinInr: 1000000, locations: ["tamil nadu", "India"] },
    ],
    [
      "ashby",
      { "api.ashbyhq.com": { jobs: [{ id: "a1", title: "Data Engineer", location: "Hyderabad", isListed: true, descriptionPlain: "Spark", jobUrl: "https://jobs.ashbyhq.com/acme/a1", publishedAt: "2026-11-02" }, { id: "a2", title: "Hidden", isListed: false, jobUrl: "https://x.example" }] } },
      { externalId: "a1", title: "Data Engineer" },
    ],
    [
      "recruitee",
      { "recruitee.com/api/offers": { offers: [{ id: 5, title: "QA Engineer", status: "published", city: "Pune", country: "India", country_code: "IN", description: "<p>Selenium</p>", requirements: "<p>2 years</p>", careers_url: "https://acme.recruitee.com/o/qa", tags: ["selenium"] }] } },
      { externalId: "acme:5", title: "QA Engineer", tags: ["selenium"] },
    ],
    [
      "keka",
      { "jobs/default/active": [{ id: 7, title: "React Developer", description: "<p>React</p>", jobLocations: [{ city: "Mumbai" }] }], careerportalinfo: { organizationName: "Acme India" } },
      { externalId: "acme:7", url: "https://acme.keka.com/careers/jobdetails/7", locations: ["Mumbai"] },
    ],
    [
      "instahyre",
      { instahyre: { meta: { total_count: 1 }, objects: [{ id: 99, title: "Platform Engineer", employer: { company_name: "Zed", employee_count: 120 }, locations: "Bangalore, Pune", keywords: ["kubernetes"], public_url: "https://www.instahyre.com/job-99" }] } },
      { externalId: "99", company: "Zed", companySize: 120, locations: ["Bangalore", "Pune"], tags: ["kubernetes"] },
    ],
  ];

  it.each(cases)("%s maps the listing", async (provider, routes, want) => {
    const jobs = await fetchWith(provider, routes);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject(want);
  });

  it.each(["greenhouse", "lever", "ashby", "recruitee", "keka", "instahyre"] as const)("%s fails loudly when the shape changes", async (provider) => {
    const routes = { "": { unexpected: true } };
    await expect(fetchWith(provider, routes)).rejects.toThrow(/expected a list/);
  });

  it("keka survives a missing company endpoint", async () => {
    const jobs = await SOURCES.keka!.fetch({ ...board, companyName: "" }, context(fakeHttp({ "jobs/default/active": [{ id: 1, title: "SDE" }] })));
    expect(jobs[0]!.company).toBe("acme");
  });

  it("zoho reads the embedded list and fetches details only for new jobs", async () => {
    const embedded = JSON.stringify([{ id: "1", Posting_Title: "React Developer", City: "Pune" }, { id: "2", Posting_Title: "Old Job" }]).replace(/"/g, "&quot;");
    const http = fakeHttp({ "/jobs/Careers/1": jsonLd("React Developer"), "/jobs/Careers": `<input type="hidden" id="jobs" value="${embedded}">` });
    const jobs = await SOURCES.zoho!.fetch({ board: "acme.zohorecruit.in", region: "", companyName: "Acme" }, context(http, ["acme.zohorecruit.in:2"]));
    expect(jobs.map((j) => j.title)).toEqual(["React Developer", "Old Job"]);
    expect(jobs[0]!.description).toBe("React and TypeScript");
    expect(jobs[1]!.description).toBeUndefined();
    expect(http.calls).toHaveLength(2);
    await expect(SOURCES.zoho!.fetch(board, context(fakeHttp({ Careers: "<html></html>" })))).rejects.toThrow(/no job list/);
  });

  it("freshteam pages until nothing new, and respects the detail budget", async () => {
    const listing = `<a href="/jobs/abcdef1/react-developer">x</a><a href="/jobs/abcdef2/sde">y</a><a href="/jobs/known99/old">z</a>`;
    const http = fakeHttp({ "?page=": listing, abcdef1: jsonLd("React Developer"), abcdef2: jsonLd("SDE") });
    const jobs = await SOURCES.freshteam!.fetch(board, context(http, ["acme:known99"], 1));
    expect(http.calls.filter((u) => u.includes("?page="))).toHaveLength(2);
    // Every listed job counts as seen; one beyond the budget just has no details yet.
    expect(jobs.map((j) => [j.externalId, j.title])).toEqual([["acme:abcdef1", "React Developer"], ["acme:abcdef2", ""], ["acme:known99", ""]]);
  });
});

describe("normalising", () => {
  const raw: RawJob = { externalId: "1", title: "  Senior   React Developer ", company: "Acme Pvt Ltd", locations: ["Bangalore"], description: "3-5 years experience with React", salaryLabel: "₹12L - ₹18L", url: "https://x.example" };

  it("derives only what the text supports", () => {
    expect(normaliseJob(raw)).toMatchObject({ title: "Senior React Developer", expMin: 3, expMax: 5, salaryMinInr: 1200000, salaryMaxInr: 1800000, skills: ["react"], remote: null });
    expect(normaliseJob({ ...raw, description: undefined, salaryLabel: undefined })).toMatchObject({ description: null, expMin: null, salaryMinInr: null });
  });

  it("fingerprints the same job from two sources alike", () => {
    expect(fingerprint("Acme Pvt Ltd", "Urgent hiring! React Developer | Bangalore", "Bengaluru")).toBe(fingerprint("ACME", "React Developer", "Bengaluru"));
  });

  it("keeps tech roles and Indian or open-remote locations", () => {
    expect(isTechRole("Software Engineer", [])).toBe(true);
    expect(isTechRole("Associate", ["react", "node.js", "aws"])).toBe(true);
    expect(isTechRole("Sales Developer", ["react"])).toBe(false);
    expect(isTechRole("Office Manager", ["excel"])).toBe(false);
    expect(isRelevantLocation(["tamil nadu"], null)).toBe(true);
    expect(isRelevantLocation(["Remote"], true)).toBe(true);
    expect(isRelevantLocation([], null)).toBe(true);
    expect(isRelevantLocation(["Remote - European Union"], true)).toBe(false);
    expect(isRelevantLocation(["Remote (US only)"], null)).toBe(false);
    expect(isRelevantLocation(["Berlin"], null)).toBe(false);
  });
});

describe("running a batch", () => {
  const rows: BoardRow[] = [
    { id: "ok", board: "good", region: "", companyName: "Good", failures: 0 },
    { id: "bad", board: "broken", region: "", companyName: "Broken", failures: 2 },
  ];

  function memoryStore(known: string[] = []) {
    const log: string[] = [];
    const store: IngestStore = {
      knownIds: async () => new Set(known),
      save: async (id, jobs, seen) => (log.push(`save ${id} ${jobs.length}/${seen.length}`), { added: jobs.length, updated: 0 }),
      closeMissing: async (id, seen) => (log.push(`close-missing ${id} keep ${seen.join(",")}`), 0),
      closeStale: async (id, days) => (log.push(`close-stale ${id} ${days}d`), 0),
      discover: async (boards) => void boards.forEach((x) => log.push(`found ${x.provider}:${x.board}`)),
      recordMisses: async (category, terms) => void terms.forEach((term) => log.push(`miss ${category} ${term}`)),
      succeed: async (x, count) => void log.push(`ok ${x.id} ${count}`),
      fail: async (x, error, hours) => void log.push(`fail ${x.id} ${hours}h ${error}`),
      pause: async (x, hours) => void log.push(`pause ${x.id} ${hours}h`),
    };
    return { store, log, closes: () => log.filter((line) => line.startsWith("close")) };
  }

  const listing = (...jobs: object[]) => ({ jobs });
  const gh = (id: number, extra: object = {}) => ({ id, title: "Software Engineer", location: { name: "Pune" }, absolute_url: `https://boards.greenhouse.io/good/jobs/${id}`, ...extra });
  const one = rows.slice(0, 1);

  it("closes what a complete listing no longer has, and keeps filtered jobs open", async () => {
    const { store, closes, log } = memoryStore(["1", "2"]);
    const http = fakeHttp({ "boards/good": listing(gh(1), gh(2, { location: { name: "Berlin" } })) });
    await runIngest(SOURCES.greenhouse!, one, store, http);
    expect(closes()).toEqual(["close-missing ok keep 1,2"]);
    expect(log).toContain("save ok 1/2");
    expect(log).toContain("found greenhouse:good");
  });

  it("closes nothing when the crawl failed", async () => {
    const { store, closes } = memoryStore();
    await runIngest(SOURCES.greenhouse!, one, store, fakeHttp({}));
    await runIngest(SOURCES.greenhouse!, one, store, fakeHttp({ "boards/good": { unexpected: true } }));
    expect(closes()).toEqual([]);
  });

  it("closes nothing when part of the listing was unusable", async () => {
    const { store, closes } = memoryStore(["1"]);
    await runIngest(SOURCES.greenhouse!, one, store, fakeHttp({ "boards/good": listing(gh(1), { id: 2 }) }));
    expect(closes()).toEqual([]);
  });

  it("closes nothing, and fails the board, when every item is unusable", async () => {
    const { store, closes, log } = memoryStore();
    await runIngest(SOURCES.greenhouse!, one, store, fakeHttp({ "boards/good": listing({ id: 1 }) }));
    expect(closes()).toEqual([]);
    expect(log.at(-1)).toContain("none were usable");
  });

  it("closes aggregator jobs only after days unseen, and resumes a long listing", async () => {
    const page = { meta: { total_count: 10_000 }, objects: [{ id: 1, title: "SDE", employer: { company_name: "Z" }, locations: "Pune", public_url: "https://www.instahyre.com/job-1" }] };
    const first = memoryStore();
    const result = await runIngest(SOURCES.instahyre!, one, first.store, fakeHttp({ instahyre: page }));
    expect(result).toMatchObject({ done: [], offset: 700 });
    expect(first.closes()).toEqual([]);

    const last = memoryStore();
    const end = fakeHttp({ instahyre: { ...page, meta: { total_count: 701 } } });
    expect(await runIngest(SOURCES.instahyre!, one, last.store, end, { offset: result.offset })).toMatchObject({ done: ["ok"], offset: 0 });
    expect(end.calls[0]).toContain("offset=700");
    expect(last.closes()).toEqual(["close-stale ok 3d"]);
  });

  it("fetches details only for new India tech jobs, within the budget", async () => {
    const jobs = listing(gh(1), gh(2), gh(3), gh(4, { title: "Office Manager" }), gh(5, { location: { name: "Berlin" } }));
    const http = fakeHttp({ "?content=false": jobs, "jobs/2": gh(2, { content: "Go" }), "jobs/3": gh(3) });
    const { store } = memoryStore(["1"]);
    const result = await runIngest(SOURCES.greenhouse!, one, store, http, { detailBudget: 1 });
    expect(http.calls.filter((url) => /jobs\/\d/.test(url))).toEqual(["https://boards-api.greenhouse.io/v1/boards/good/jobs/2"]);
    expect(result.detailsUsed).toBe(1);
  });

  it("logs unknown skill and place words only", async () => {
    const { store, log } = memoryStore();
    const offer = { offers: [{ id: 1, title: "Software Engineer", careers_url: "https://good.recruitee.com/o/1", location: "Zirakpur", country_code: "IN", tags: ["react", "Qiskit", "hr@good.example"] }] };
    await runIngest(SOURCES.recruitee!, one, store, fakeHttp({ recruitee: offer }));
    expect(log.filter((line) => line.startsWith("miss"))).toEqual(["miss skill qiskit", "miss location zirakpur"]);
  });

  it("isolates a failing board, records health and stops at the deadline", async () => {
    const { store, log } = memoryStore();
    const { totals, done } = await runIngest(SOURCES.greenhouse!, rows, store, fakeHttp({ "boards/good": listing(gh(1)) }));
    expect(totals).toEqual({ ok: 1, failed: 1, added: 1, updated: 0, closed: 0 });
    expect(done).toEqual(["ok", "bad"]);
    expect(log.at(-1)).toBe("fail bad 24h HTTP 404 from boards-api.greenhouse.io");
    expect((await runIngest(SOURCES.greenhouse!, rows, store, fakeHttp({}), { deadline: () => true })).done).toEqual([]);
    expect([0, 1, 2, 3, 9].map(cooldownHours)).toEqual([1, 6, 24, 72, 72]);
  });
});

describe("polite HTTP", () => {
  function setup(responses: Response[]) {
    let clock = 0;
    const slept: number[] = [];
    const seen: string[] = [];
    const http = createHttp({
      userAgent: "VouchBot/1.0 (+https://vouch.example/bot)",
      now: () => clock,
      sleep: async (ms) => void ((clock += ms), slept.push(ms)),
      fetch: (async (_url: string, init: RequestInit) => {
        seen.push(new Headers(init.headers).get("user-agent")!);
        return responses.shift() ?? new Response("{}");
      }) as typeof fetch,
    });
    return { http, slept, seen };
  }

  it("identifies itself and spaces requests per host", async () => {
    const { http, slept, seen } = setup([]);
    await http.json("https://a.example/1");
    await http.json("https://a.example/2");
    await http.json("https://www.instahyre.com/x");
    await http.json("https://www.instahyre.com/y");
    expect(seen[0]).toContain("VouchBot/1.0");
    expect(slept).toEqual([500, 2000]);
  });

  it("pauses the whole host after a 429, doubling", async () => {
    const { http, slept } = setup([new Response("", { status: 429, headers: { "retry-after": "5" } }), new Response("", { status: 429 })]);
    await expect(http.json("https://a.example/1")).rejects.toMatchObject({ status: 429 });
    await expect(http.json("https://a.example/2")).rejects.toMatchObject({ status: 429 });
    await http.json("https://a.example/3");
    expect(slept).toEqual([5000, 120000]);
  });

  it("refuses oversized responses", async () => {
    const { http } = setup([new Response("x", { headers: { "content-length": "99999999" } })]);
    await expect(http.json("https://a.example")).rejects.toThrow(/too large/);
  });
});

describe("recognising boards", () => {
  it.each<[string, string | null]>([
    ["https://boards.greenhouse.io/Acme/jobs/1", "greenhouse:acme"],
    ["https://job-boards.greenhouse.io/acme", "greenhouse:acme"],
    ["https://boards.greenhouse.io/embed/job_app?for=acme", "greenhouse:acme"],
    ["jobs.lever.co/acme/123", "lever:acme"],
    ["https://jobs.eu.lever.co/acme", "lever:acme:eu"],
    ["https://jobs.ashbyhq.com/acme", "ashby:acme"],
    ["https://acme.recruitee.com/o/x", "recruitee:acme"],
    ["https://acme.keka.com/careers", "keka:acme"],
    ["https://acme.zohorecruit.in/jobs/Careers", "zoho:acme.zohorecruit.in"],
    ["https://acme.freshteam.com/jobs", "freshteam:acme"],
    ["https://www.example.com/careers", null],
    ["https://boards.greenhouse.io/", null],
    ["not a url ::", null],
  ])("%s", (url, want) => {
    const found = recognise(url);
    expect(found ? [found.provider, found.board, found.region].filter(Boolean).join(":") : null).toBe(want);
  });
});

describe("being told to slow down", () => {
  const rows: BoardRow[] = ["1", "2"].map((board) => ({ id: board, board, region: "", companyName: "", failures: 0 }));
  const page = { meta: { total_count: 10_000 }, objects: [{ id: 1, title: "SDE", employer: { company_name: "Z" }, locations: "Pune", public_url: "https://www.instahyre.com/job-1" }] };

  function recording() {
    const log: string[] = [];
    const store: IngestStore = {
      knownIds: async () => new Set(),
      save: async (id, jobs) => (log.push(`save ${id} ${jobs.length}`), { added: jobs.length, updated: 0 }),
      closeMissing: async () => (log.push("close"), 0),
      closeStale: async () => (log.push("close"), 0),
      discover: async () => undefined,
      recordMisses: async () => undefined,
      succeed: async (x) => void log.push(`ok ${x.id}`),
      fail: async (x) => void log.push(`fail ${x.id}`),
      pause: async (x, hours) => void log.push(`pause ${x.id} ${hours}h`),
    };
    return { log, store };
  }

  const refusingAfter = (pages: number, retryAfter: number | null = null): Http => {
    let served = 0;
    return {
      json: async (url) => {
        if (served++ >= pages) throw new HttpError(429, url, retryAfter);
        return page;
      },
      text: async () => "",
    };
  };

  it("keeps what was read before the refusal and closes nothing", async () => {
    const { log, store } = recording();
    await runIngest(SOURCES.instahyre!, rows.slice(0, 1), store, refusingAfter(2));
    expect(log).toEqual(["save 1 2", "ok 1", "pause 1 1h"]);
  });

  it("ends the batch when refused outright", async () => {
    const { log, store } = recording();
    const result = await runIngest(SOURCES.instahyre!, rows, store, refusingAfter(0));
    expect(result).toMatchObject({ throttled: true, done: ["1"] });
    expect(log).toEqual(["fail 1", "pause 1 1h"]);
  });

  it("waits as long as the site asks when that is longer than usual", async () => {
    for (const pages of [0, 2]) {
      const { log, store } = recording();
      await runIngest(SOURCES.instahyre!, rows.slice(0, 1), store, refusingAfter(pages, 4 * 3600));
      expect(log.at(-1)).toBe("pause 1 4h");
    }
  });

  it("reads Retry-After as seconds or as a date", async () => {
    const at = Date.parse("2026-11-30T12:00:00Z");
    for (const [header, seconds] of [["30", 30], ["Mon, 30 Nov 2026 12:02:00 GMT", 120], ["soon", null]] as const) {
      const http = createHttp({
        userAgent: "VouchBot/1.0",
        now: () => at,
        sleep: async () => undefined,
        fetch: (async () => new Response("", { status: 429, headers: { "retry-after": header } })) as typeof fetch,
      });
      await expect(http.json("https://a.example")).rejects.toMatchObject({ retryAfterSeconds: seconds });
    }
  });
});

/** People and email finding, against canned API answers. */
import { describe, expect, it } from "vitest";

import { fromPattern, hunterEmailFinder, nameParts, sameCompany, statusFrom } from "@/supabase/functions/_shared/providers/emails";
import { providersFrom } from "@/supabase/functions/_shared/providers";
import { mockEmailFinder, mockPeopleFinder } from "@/supabase/functions/_shared/providers/mock";
import { parseResult, searchApiPeopleFinder, serpApiPeopleFinder } from "@/supabase/functions/_shared/providers/people";
import { rankPeople } from "@/supabase/functions/_shared/providers/rank";
import type { Person } from "@/supabase/functions/_shared/providers/types";

const person = (fullName: string, title = "Software Engineer", about = ""): Person => ({ fullName, title, about, linkedinUrl: null });

function api(answers: Record<string, unknown>, status = 200) {
  const calls: { url: string; headers: Headers }[] = [];
  const doFetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, headers: new Headers(init?.headers) });
    const key = Object.keys(answers).find((k) => url.includes(k));
    return new Response(JSON.stringify(key ? answers[key] : {}), { status });
  }) as typeof fetch;
  return { calls, doFetch };
}

describe("reading search results", () => {
  const link = "https://in.linkedin.com/in/priya?trk=x";

  it("reads name and role, and drops tracking", () => {
    expect(parseResult("Priya Iyer - Engineering Manager - Northwind | LinkedIn", link, "", "Northwind")).toMatchObject({
      fullName: "Priya Iyer",
      title: "Engineering Manager",
      linkedinUrl: "https://in.linkedin.com/in/priya",
    });
  });

  it.each([
    ["not a profile", "Priya - Northwind", "https://linkedin.com/company/northwind", ""],
    ["left the company", "Priya Iyer - Ex-Northwind - Zed", link, ""],
    ["says previously", "Priya Iyer - Engineer - Zed | LinkedIn", link, "Previously at Northwind."],
    ["company not named", "Priya Iyer - Engineer - Zed", link, "Loves Go"],
    ["not a name", "10 jobs - Northwind", link, ""],
  ])("ignores a result that is %s", (_why, title, url, snippet) => {
    expect(parseResult(title, url, snippet, "Northwind")).toBeNull();
  });

  it("searches by role and removes repeats", async () => {
    const result = { title: "Priya Iyer - SDE - Northwind | LinkedIn", link, snippet: "" };
    const { calls, doFetch } = api({ serpapi: { organic_results: [result, result] } });
    const found = await serpApiPeopleFinder("k", doFetch).find({ company: "Northwind", roleKeywords: ["engineer", "recruiter"], location: "Pune", limit: 5 });
    expect(found).toHaveLength(1);
    expect(calls).toHaveLength(2);
    expect(decodeURIComponent(calls[0]!.url).replace(/\+/g, " ")).toContain('site:linkedin.com/in "Northwind" "engineer" Pune');
  });
});

describe("addresses", () => {
  it.each<[string, string | null]>([
    ["Priya Iyer", "priya.iyer"],
    ["Dr. José D'Souza", "jose.dsouza"],
    ["Rahul Kumar Verma, PMP", "rahul.verma"],
    ["A. Sharma", null],
    ["Prakash", null],
  ])("%s", (name, local) => {
    const parts = nameParts(name);
    expect(parts ? `${parts.first}.${parts.last}` : null).toBe(local);
  });

  it("fills a pattern only with a sound domain", () => {
    expect(fromPattern("{f}{last}", "Priya Iyer", "northwind.example")).toBe("piyer@northwind.example");
    expect(fromPattern("{first}", "Priya Iyer", "not a domain")).toBeNull();
    expect(fromPattern("{unknown}", "Priya Iyer", "northwind.example")).toBeNull();
  });

  it("treats only a valid verdict as verified", () => {
    expect(["valid", "accept_all", "webmail", "invalid", "disposable", "unknown", ""].map(statusFrom)).toEqual([
      "verified", "risky", "risky", "invalid", "invalid", "unknown", "unknown",
    ]);
  });

  it("verifies what it finds and keeps the key out of the address", async () => {
    const { calls, doFetch } = api({ "email-finder": { data: { email: "Priya@northwind.example" } }, "email-verifier": { data: { status: "accept_all" } } });
    expect(await hunterEmailFinder("secret-key", doFetch).find(person("Priya Iyer"), "northwind.example")).toEqual({
      email: "priya@northwind.example",
      status: "risky",
      source: "hunter",
    });
    expect(calls.every((c) => !c.url.includes("secret-key") && c.headers.get("x-api-key") === "secret-key")).toBe(true);
  });

  it("never marks a guessed address as usable", async () => {
    const { doFetch } = api({ "email-finder": { data: {} }, "domain-search": { data: { pattern: "{first}" } } });
    expect(await hunterEmailFinder("k", doFetch).find(person("Priya Iyer"), "northwind.example")).toMatchObject({ email: "priya@northwind.example", status: "unknown" });
  });

  it.each([
    [401, false, /rejected the API key/],
    [429, true, /limit reached/],
    [503, true, /failed \(503\)/],
  ])("reports a %i without the key or address", async (status, retryable, message) => {
    const { doFetch } = api({}, status);
    const error = await hunterEmailFinder("secret-key", doFetch).find(person("Priya Iyer"), "n.example").catch((e: unknown) => e as Error & { retryable: boolean });
    expect(error).toMatchObject({ retryable });
    expect((error as Error).message).toMatch(message);
    expect((error as Error).message).not.toMatch(/secret-key|http/);
  });
});

describe("choosing providers", () => {
  const env = (values: Record<string, string>) => (name: string) => values[name];

  it("has none without keys, so nothing is invented in production", () => {
    expect(providersFrom(env({}))).toBeNull();
  });

  it("refuses stand-ins on the live site even if switched on", () => {
    expect(providersFrom(env({ ALLOW_MOCK_PROVIDERS: "true", VERCEL_ENV: "production" }))).toBeNull();
  });

  it("uses stand-ins only when switched on, and never mixes them with real ones", () => {
    expect(providersFrom(env({ ALLOW_MOCK_PROVIDERS: "true" }))?.people.name).toBe("mock");
    expect(providersFrom(env({ SERPAPI_API_KEY: "a", HUNTER_API_KEY: "b" }))?.emails.name).toBe("hunter");
    expect(providersFrom(env({ ALLOW_MOCK_PROVIDERS: "true", SERPAPI_API_KEY: "a" }))).toBeNull();
    expect(providersFrom(env({ SEARCHAPI_API_KEY: "a", HUNTER_API_KEY: "b" }))?.people.name).toBe("searchapi");
  });

  it("only ever makes up addresses that cannot receive mail", async () => {
    const people = await mockPeopleFinder.find({ company: "Real Company", roleKeywords: [], location: "", limit: 6 });
    for (const found of people) {
      const { email } = await mockEmailFinder.find(found, "realcompany.com");
      expect(email).toMatch(/\.example$/);
    }
  });
});

describe("ranking", () => {
  const people = [
    person("Rec One", "Technical Recruiter"),
    person("Rec Two", "Talent Partner"),
    person("Boss", "Engineering Manager"),
    person("Peer", "Frontend Developer"),
    person("Old Friend", "Product Designer", "Example Institute of Technology"),
    person("Sales Lead", "Sales Manager"),
    person("Peer", "Frontend Developer"),
    person("Asha Rao", "Developer"),
  ];

  it("mixes kinds, alumni first, and drops repeats and yourself", () => {
    const ranked = rankPeople(people, { jobTitle: "Frontend Engineer", schools: ["Example Institute of Technology"], excludeName: "Asha Rao" });
    expect(ranked.map((r) => [r.person.fullName, r.kind])).toEqual([
      ["Old Friend", "alumni"],
      ["Peer", "peer"],
      ["Boss", "manager"],
      ["Rec One", "recruiter"],
      ["Sales Lead", "other"],
      ["Rec Two", "recruiter"],
    ]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe("SearchApi", () => {
  it("sends the key in a header and reads the same results", async () => {
    let asked: { url: string; headers: unknown } | undefined;
    const doFetch = (async (url: string, init: RequestInit) => {
      asked = { url, headers: init.headers };
      return new Response(JSON.stringify({ organic_results: [{ title: "Priya Iyer - Engineer - Northwind | LinkedIn", link: "https://in.linkedin.com/in/priya", snippet: "" }] }));
    }) as typeof fetch;
    const found = await searchApiPeopleFinder("secret-key", doFetch).find({ company: "Northwind", roleKeywords: ["engineer"], location: "Pune", limit: 1 });
    expect(found.map((p) => p.fullName)).toEqual(["Priya Iyer"]);
    expect(asked!.url).not.toContain("secret-key");
    expect(asked!.headers).toEqual({ Authorization: "Bearer secret-key" });
  });
});

describe("looking up a company's website", () => {
  it.each<[string, string, string, boolean]>([
    ["Hevo Data", "Hevo", "hevodata.com", true],
    ["Northwind Pvt Ltd", "Northwind", "northwind.example", true],
    ["Postman", "Postman Inc.", "getpostman.example", true],
    ["Atlan", "Atlantic Records", "atlantic.example", false],
    ["Sun", "Sunrise Foods", "sunrise.example", false],
    ["AI", "AI", "ai.example", false],
  ])("matches %s with %s at %s: %s", (asked, organisation, domain, same) => {
    expect(sameCompany(asked, organisation, domain)).toBe(same);
  });

  const answer = (data: unknown) => {
    const asked: string[] = [];
    const doFetch = (async (url: string) => {
      asked.push(String(url));
      return new Response(JSON.stringify({ data }));
    }) as typeof fetch;
    return { finder: hunterEmailFinder("secret-key", doFetch), asked };
  };

  it("asks by name and keeps only a clear match", async () => {
    const good = answer({ domain: "hevodata.com", organization: "Hevo Data", pattern: "{first}" });
    expect(await good.finder.websiteOf!("Hevo Data")).toBe("hevodata.com");
    expect(good.asked[0]).toContain("company=Hevo+Data");
    expect(good.asked[0]).not.toContain("secret-key");
    expect(await answer({ domain: "other.example", organization: "Other" }).finder.websiteOf!("Hevo Data")).toBeNull();
    expect(await answer({}).finder.websiteOf!("Hevo Data")).toBeNull();
  });
});

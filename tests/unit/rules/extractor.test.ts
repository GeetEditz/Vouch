/** Cases from docs/rules/job-extractor-cases.md against small HTML pages. */
import { describe, expect, it } from "vitest";

import { extractFromHtml, MAX_DESCRIPTION } from "@/lib/rules/extractor";
import { decodeEntities, htmlToText, inputValue, jsonLdBlocks, links, metaContent } from "@/lib/rules/html";
import { toJobPosting } from "@/lib/rules/jsonld";
import { assertPublicUrl, isPrivateAddress, stripTracking } from "@/lib/rules/url-safety";

const URL_A = "https://careers.acme.example/jobs/1?utm_source=x";
const filler = "<p>Responsibilities and requirements: you will build features, review code and work with design. We value care and ownership in everything we ship to customers, and we expect you to write tests and mentor others.</p>";
const posting = (over: Record<string, unknown> = {}) => ({
  "@context": "https://schema.org",
  "@type": "JobPosting",
  title: "Frontend Engineer",
  hiringOrganization: { "@type": "Organization", name: "Acme", sameAs: "https://www.acme.example" },
  jobLocation: { "@type": "Place", address: { addressLocality: "Pune", addressCountry: "IN" } },
  description: "<p>We use React and TypeScript. 2-4 years of experience.</p>",
  datePosted: "2026-11-01",
  ...over,
});
// Real pages escape "</" inside JSON-LD, or the script tag would end early.
const ld = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data).replace(/<\//g, "<\\/")}</script>`;
const page = (head: string, body = filler) => `<html><head>${head}</head><body>${body}</body></html>`;

type Case = [id: string, html: string, url: string, want: Record<string, unknown>];

const PAGES: Case[] = [
  ["J1 one posting", page(ld(posting())), URL_A, { status: "ok", title: "Frontend Engineer", company: "Acme", locations: ["Pune, IN"], min: 2, max: 4, domain: "acme.example" }],
  ["J2 several blocks", page(ld({ "@type": "Organization" }) + ld(posting())), URL_A, { status: "ok", title: "Frontend Engineer" }],
  ["J3 inside @graph", page(ld({ "@graph": [{ "@type": "WebPage" }, posting()] })), URL_A, { status: "ok", company: "Acme" }],
  ["J4 type array", page(ld(posting({ "@type": ["JobPosting", "Thing"] }))), URL_A, { status: "ok" }],
  ["J5 several postings, none matching", page(ld([posting(), posting({ title: "Other" })])), URL_A, { status: "needs_input", note: /several jobs/ }],
  ["J5 several postings, one matching", page(ld([posting({ title: "Other", url: "https://careers.acme.example/jobs/2" }), posting({ url: "https://careers.acme.example/jobs/1" })])), URL_A, { status: "ok", title: "Frontend Engineer" }],
  ["J6 malformed block skipped", page(`<script type="application/ld+json">{oops</script>${ld(posting())}`), URL_A, { status: "ok" }],
  ["J7 raw newlines in strings", page(`<script type="application/ld+json">{"@type":"JobPosting","title":"Backend\nEngineer","hiringOrganization":"Acme"}</script>`), URL_A, { status: "ok", title: "Backend Engineer" }],
  ["J8 encoded description", page(ld(posting({ description: "&lt;p&gt;Node.js &amp;amp; Redis&lt;/p&gt;" }))), URL_A, { status: "ok", skills: ["node.js", "redis"] }],
  ["J9 organisation string", page(ld(posting({ hiringOrganization: "Zed Labs" }))), URL_A, { company: "Zed Labs" }],
  ["J10 location array and string", page(ld(posting({ jobLocation: ["Bengaluru", { name: "Chennai" }, { address: "Delhi" }] }))), URL_A, { locations: ["Bengaluru", "Chennai", "Delhi"] }],
  ["J11 telecommute", page(ld(posting({ jobLocationType: "TELECOMMUTE", jobLocation: undefined }))), URL_A, { remote: true, locations: [] }],
  ["J12 experience months", page(ld(posting({ experienceRequirements: { monthsOfExperience: 36 } }))), URL_A, { min: 3, max: null }],
  ["J13 INR salary", page(ld(posting({ baseSalary: { currency: "INR", value: { minValue: 100000, maxValue: 150000, unitText: "MONTH" } } }))), URL_A, { salary: [1200000, 1800000] }],
  ["J13 other currency ignored", page(ld(posting({ baseSalary: { currency: "USD", value: 100000 } }))), URL_A, { salary: [null, null] }],
  ["J14 expired is kept", page(ld(posting({ validThrough: "2020-01-01" }))), URL_A, { status: "ok", expiresAt: "2020-01-01T00:00:00.000Z" }],
  ["M1 role at company", page(`<meta property="og:title" content="Frontend Engineer at Acme Corp">`), "https://boards.greenhouse.io/acme/jobs/1", { status: "ok", title: "Frontend Engineer", company: "Acme Corp", domain: null }],
  ["M1 company | role", page(`<meta property="og:title" content="Acme | Platform Engineer">`), URL_A, { status: "ok", title: "Platform Engineer", company: "Acme" }],
  ["M2 site name", page(`<meta property="og:site_name" content="Zeta"><meta property="og:title" content="Data Engineer">`, `<h1>Data Engineer</h1>${filler}`), URL_A, { status: "ok", company: "Zeta" }],
  ["M3 h1 and domain", page("", `<h1>React Developer</h1>${filler}`), "https://jobs.zephyr.co.in/r/9", { status: "ok", title: "React Developer", company: "Zephyr" }],
  ["M4 no company from a job board", page("", `<h1>React Developer</h1>${filler}`), "https://jobs.lever.co/xyz/1", { status: "needs_input", missing: ["company"] }],
  ["M5 generic heading", page(`<title>Careers</title>`, `<h1>Open Positions</h1>${filler}`), URL_A, { status: "needs_input", missing: ["title"] }],
  ["M6 not a job page", page(`<title>Our story | Acme</title>`, `<h1>Our story</h1><p>${"We make fine tools for people who build things. ".repeat(8)}</p>`), URL_A, { status: "needs_input", note: /look like a job/ }],
  ["P11 JavaScript shell", page(`<title>Acme</title>`, `<div id="root"></div><script>app()</script>`), URL_A, { status: "needs_input", note: /needs a browser/ }],
  ["X7 salary in text", page(ld(posting({ description: "CTC ₹12L – ₹18L per annum. React." }))), URL_A, { salary: [1200000, 1800000] }],
  ["X8 scripts removed", page(ld(posting({ description: "<script>steal()</script><p onclick='x()'>Hello React</p>" }))), URL_A, { description: "Hello React" }],
];

it("has at least the 20 required pages", () => {
  expect(PAGES.length).toBeGreaterThanOrEqual(20);
});

describe.each(PAGES)("page %s", (_, html, url, want) => {
  const result = extractFromHtml(html, url);
  const { job } = result;

  it("extracts as documented", () => {
    const got: Record<string, unknown> = {
      status: result.status,
      missing: result.missing,
      title: job.title,
      company: job.company,
      domain: job.companyDomain,
      locations: job.locations,
      remote: job.remote,
      min: job.experience.min,
      max: job.experience.max,
      salary: [job.salaryMinInr, job.salaryMaxInr],
      expiresAt: job.expiresAt,
      description: job.description,
      skills: job.skills,
    };
    for (const [key, value] of Object.entries(want)) {
      if (key === "note") expect(result.note).toMatch(value as RegExp);
      else if (key === "skills") expect(job.skills).toEqual(expect.arrayContaining(value as string[]));
      else expect(got[key], key).toEqual(value);
    }
  });

  it("matches its golden output", () => {
    expect(result).toMatchSnapshot();
  });
});

describe("limits and robustness", () => {
  it("U9 strips tracking and X9 truncates", () => {
    const result = extractFromHtml(page(ld(posting({ description: "React ".repeat(10_000) }))), URL_A);
    expect(result.job.sourceUrl).toBe("https://careers.acme.example/jobs/1");
    expect(result.job.description.length).toBe(MAX_DESCRIPTION);
  });

  it("X10 never throws on random markup", () => {
    let seed = 11;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const bits = ["<", ">", "/", "div", "script", "meta ", 'content="', '"', "&#", "x110000;", "{", "}", "JobPosting", "application/ld+json", " ", "\n", "h1", "=", "'"];
    for (let i = 0; i < 300; i++) {
      const html = Array.from({ length: Math.floor(random() * 120) }, () => bits[Math.floor(random() * bits.length)]).join("");
      expect(() => extractFromHtml(html, URL_A)).not.toThrow();
    }
    expect(() => extractFromHtml(ld({ "@type": "JobPosting", jobLocation: [null, 4], hiringOrganization: 7, url: "http://[" }), URL_A)).not.toThrow();
  });
});

describe("HTML reading", () => {
  it("decodes entities and keeps unknown ones", () => {
    expect(decodeEntities("&amp;&#65;&#x42;&bogus;&#x110000;")).toBe("&AB&bogus;&#x110000;");
    expect(htmlToText("<ul><li>One</li><li>Two</li></ul>")).toBe("• One\n\n• Two");
    expect(metaContent("<meta name=description content='Hi'>", "description")).toBe("Hi");
    expect(metaContent("<meta name=other content=x>", "description")).toBe("");
    expect(inputValue(`<input id="jobs" value="[1]">`, "jobs")).toBe("[1]");
    expect(inputValue(`<input id="jobs">`, "jobs")).toBeNull();
    expect(inputValue("", "jobs")).toBeNull();
    expect(links(`<a href="/a">x</a><a name="n">y</a>`)).toEqual(["/a"]);
    expect(jsonLdBlocks(`<script type='application/ld+json'><![CDATA[{"a":1}]]></script>`)).toEqual([{ a: 1 }]);
  });

  it("J15 resolves relative links and ignores social sites as the company domain", () => {
    const result = toJobPosting(posting({ url: "/jobs/9", hiringOrganization: { name: "A", sameAs: "https://linkedin.com/company/a" } }), URL_A);
    expect(result.url).toBe("https://careers.acme.example/jobs/9");
    expect(result.companyDomain).toBeNull();
    expect(toJobPosting({ url: "javascript:alert(1)", datePosted: "never" }, URL_A)).toMatchObject({ url: null, postedAt: null, title: "" });
  });
});

describe("pasted URL safety (U1–U8)", () => {
  it.each([
    "file:///etc/passwd", "javascript:alert(1)", "data:text/html,x", "ftp://example.com/a",
    "http://localhost/a", "http://app.localhost/", "http://127.0.0.1/", "http://2130706433/", "http://0x7f.0.0.1/",
    "http://10.0.0.5/", "http://172.16.0.1/", "http://192.168.1.1/", "http://169.254.169.254/latest/meta-data",
    "http://100.64.0.1/", "http://[::1]/", "http://[fd00::1]/", "http://[::ffff:127.0.0.1]/",
    "http://intranet/", "http://printer.local/", "https://user:pw@example.com/", "https://example.com:8080/",
    "not a url", `https://example.com/${"a".repeat(2100)}`,
  ])("rejects %s", (url) => {
    expect(assertPublicUrl(url).ok).toBe(false);
  });

  it("accepts ordinary public links", () => {
    for (const url of ["https://example.com/jobs/1", "http://example.com:80/x", "https://8.8.8.8/", "https://[2606:4700::1111]/"]) {
      expect(assertPublicUrl(url).ok).toBe(true);
    }
  });

  it("classifies resolved addresses", () => {
    for (const address of ["0.0.0.0", "224.0.0.1", "198.18.0.1", "192.0.0.8", "fe80::1", "ff02::1", "::"]) {
      expect(isPrivateAddress(address), address).toBe(true);
    }
    for (const address of ["1.1.1.1", "2001:4860:4860::8888", "example.com", "999.1.1.1", "1.2.3"]) {
      expect(isPrivateAddress(address), address).toBe(false);
    }
    expect(stripTracking(new URL("https://a.com/j?gh_jid=5&gh_src=z#apply"))).toBe("https://a.com/j?gh_jid=5");
  });
});

/** Edges of the rules code that the case tables don't reach. */
import { describe, expect, it } from "vitest";

import { parseDateRanges } from "@/lib/rules/dates";
import { parseExperience } from "@/lib/rules/experience";
import { extractFromHtml } from "@/lib/rules/extractor";
import { htmlToText, inputValue, links } from "@/lib/rules/html";
import { findJobPostings, toJobPosting } from "@/lib/rules/jsonld";
import { matchJob, type CandidateProfile, type MatchableJob } from "@/lib/rules/matcher";
import { layoutPage, type TextItem } from "@/lib/rules/pdf-layout";
import { splitSkills } from "@/lib/rules/requirements";
import { parseResumeText } from "@/lib/rules/resume";
import { assertPublicUrl } from "@/lib/rules/url-safety";

const NOW = new Date("2026-11-30T12:00:00Z");

describe("PDF layout", () => {
  const item = (text: string, x: number, y: number, width = 100): TextItem => ({ text, x, y, width });

  it("reads a single column top to bottom, joining pieces on a line", () => {
    const items = [item("Developer", 90, 700, 60), item("Asha", 10, 720, 40), item("Software", 10, 700, 70), item("  ", 0, 690)];
    expect(layoutPage(items, 600)).toBe("Asha\nSoftware Developer");
  });

  it("does not add a space inside a word or before one that has it", () => {
    expect(layoutPage([item("Java", 10, 700, 30), item("Script", 40.5, 700, 40), item(" and", 90, 700, 30)], 600)).toBe("JavaScript and");
  });

  it("reads two columns one after the other", () => {
    const left = Array.from({ length: 12 }, (_, i) => item(`L${i}`, 30, 700 - i * 20, 150));
    const right = Array.from({ length: 12 }, (_, i) => item(`R${i}`, 320, 690 - i * 20, 150));
    const text = layoutPage([...left, ...right], 600);
    expect(text.indexOf("L11")).toBeLessThan(text.indexOf("R0"));
    expect(text).toContain("L11\n\nR0");
  });

  it("keeps right-aligned dates on their lines", () => {
    const rows = Array.from({ length: 12 }, (_, i) => 700 - i * 20);
    const items = rows.flatMap((y) => [item("Engineer at Acme", 30, y, 150), item("2024", 450, y, 40)]);
    expect(layoutPage(items, 600).split("\n")[0]).toBe("Engineer at Acme 2024");
  });
});

describe("structured data", () => {
  const posting = (extra: object) =>
    toJobPosting({ "@type": "JobPosting", title: "SDE", ...extra }, "https://careers.example.com/1");

  it("reads locations in every shape", () => {
    const locations = [
      "Pune",
      { address: "Mumbai" },
      { name: "Chennai office" },
      { address: { addressLocality: "Delhi", addressCountry: { name: "India" } } },
      42,
    ];
    expect(posting({ jobLocation: locations }).locations).toEqual(["Pune", "Mumbai", "Chennai office", "Delhi, India"]);
  });

  it("reads experience and pay, ignoring what it can't trust", () => {
    expect(posting({ experienceRequirements: { monthsOfExperience: 30 } }).experience).toEqual({ min: 2, max: null });
    expect(posting({ experienceRequirements: { monthsOfExperience: -1 }, description: "2-4 years experience" }).experience).toEqual({ min: 2, max: 4 });
    expect(posting({ experienceRequirements: "5+ years" }).experience).toEqual({ min: 5, max: null });
    expect(posting({ baseSalary: { currency: "INR", value: { unitText: "MONTH", value: 100000 } } }).salaryMinInr).toBe(1200000);
    expect(posting({ baseSalary: { currency: "INR", value: 900000 } }).salaryMaxInr).toBe(900000);
    expect(posting({ baseSalary: { currency: "INR", value: { unitText: "HOUR", minValue: 10 } } }).salaryMinInr).toBeNull();
    expect(posting({ baseSalary: { currency: "USD", value: 1 } }).salaryMinInr).toBeNull();
    expect(posting({ baseSalary: "lots", datePosted: {}, url: "javascript:alert(1)" })).toMatchObject({ salaryMinInr: null, postedAt: null });
  });

  it("reads the employer, remote flag and bad blocks", () => {
    expect(posting({ hiringOrganization: "Zed", jobLocationType: "TELECOMMUTE" })).toMatchObject({ company: "Zed", remote: true, companyDomain: null });
    expect(posting({ hiringOrganization: { name: "Zed", url: "https://www.zed.example" } }).companyDomain).toBe("zed.example");
    expect(posting({ hiringOrganization: { name: "Zed", sameAs: "https://linkedin.com/company/zed" } }).companyDomain).toBeNull();
    expect(posting({ hiringOrganization: { name: "Zed", sameAs: "http://[bad" } }).companyDomain).toBeNull();
    expect(findJobPostings(`<script type="application/ld+json">not json</script><script type="application/ld+json">null</script>`)).toEqual([]);
  });
});

describe("small parsers", () => {
  it("handles empty and odd input", () => {
    expect(htmlToText("&#x41;&#66;&unknown;&#9999999999;")).toContain("AB");
    expect(inputValue("<input id=\"a\">", "a")).toBeNull();
    expect(links("<a>none</a>")).toEqual([]);
    expect(parseExperience("Experience: 3 years. We have been around 10 years.").min).toBe(3);
    expect(parseExperience("Batch of 2 years, or 4 years").min).toBeNull();
    expect(parseExperience("Entry-level role")).toEqual({ min: 0, max: 1 });
    expect(parseDateRanges("Foo 2020 - Bar 2021 and nothing", NOW).ranges.length).toBeLessThanOrEqual(1);
    expect(parseDateRanges("Xyz 2020 - Present", NOW).ranges).toHaveLength(1);
    expect(assertPublicUrl("https://[::1]/")).toMatchObject({ ok: false });
    expect(assertPublicUrl("https://printer.local./x")).toMatchObject({ ok: false });
    expect(splitSkills("")).toBeNull();
    expect(splitSkills("Requirements\n- React\nBenefits\n- Python lunches")).toBeNull();
  });

  it("extracts what it can from pages with little to go on", () => {
    expect(extractFromHtml("", "https://example.com/a").status).toBe("needs_input");
    expect(extractFromHtml("<title>Careers</title><h1>Jobs</h1>", "https://jobs.lever.co/x").job.title).toBe("");
    expect(extractFromHtml("<h1>SDE</h1>", "https://careers.acme.co.in/1").job.company).toBe("Acme");
  });
});

describe("resume edges", () => {
  const body = (extra: string) =>
    `Asha Rao\nasha@example.com\n\nSKILLS\nReact, TypeScript, Node.js, PostgreSQL, Docker\n\n${extra}\n\nBuilt dashboards and internal tools used across the company every single day of the week.`;

  it("stops a section at an unknown heading and reads loose work entries", () => {
    const result = parseResumeText(body("EXPERIENCE\nSomething unusual\nJan 2022 - Present\n\nVOLUNTEERING WORK\nTaught children"), NOW);
    expect(result.missed.join(" ")).toContain("VOLUNTEERING WORK");
  });

  it("names self-employment", () => {
    const result = parseResumeText(body("EXPERIENCE\nFreelance Developer\nJan 2023 - Present"), NOW);
    expect(result.fields.work[0]?.company).toBe("Freelance");
  });

  it("takes the company from the line below the dates", () => {
    const result = parseResumeText(body("EXPERIENCE\nSoftware Engineer\nJan 2023 - Present\nExample Labs\n• Built things"), NOW);
    expect(result.fields.work[0]).toMatchObject({ company: "Example Labs" });
  });
});

describe("matching edges", () => {
  const me: CandidateProfile = { skills: [], familiarSkills: [], experienceYears: null, internshipMonths: 0, targetRoles: [], headline: "", locations: ["Pune"], remoteOk: false, blockedNames: [], blockedDomains: [] };
  const job: MatchableJob = { title: "Software Engineer", companyName: "Acme", companyDomain: "acme.example", locations: [], remote: true, expMin: null, expMax: null, skills: [], description: null, postedAt: null, firstSeenAt: null, closed: false };

  it("copes with unknowns, blocks by domain and unlisted remote roles", () => {
    expect(matchJob(me, job).excludedBy).toBe("location");
    expect(matchJob({ ...me, blockedDomains: ["acme.example"] }, job, NOW).excludedBy).toBe("blocked");
    expect(matchJob({ ...me, remoteOk: true }, job, NOW)).toMatchObject({ eligible: true });
    expect(matchJob({ ...me, remoteOk: true }, { ...job, postedAt: "2026-11-30T00:00:00Z", closed: true }, NOW).reason).toContain("Posted today");
    expect(matchJob({ ...me, remoteOk: true, skills: ["Made-up skill"] }, { ...job, skills: ["made-up skill"] }, NOW).matchedSkills.length).toBeLessThanOrEqual(1);
  });
});

describe("labelled experience", () => {
  it.each<[string, number | null]>([
    ["Experience: 3 years", 3],
    ["Exp: 5 years", 5],
    ["Exp. - 2 yrs", 2],
    ["Minimum Experience : 4 Years", 4],
    ["Experience required: 1 year", 1],
    ["Our experience spans 25 years of history", null],
  ])("%s", (text, min) => {
    expect(parseExperience(text).min).toBe(min);
  });
});

import { describe, expect, it } from "vitest";

import { mergedMonths, parseDateRanges, statedYears, yearsFromMonths } from "@/lib/rules/dates";
import { isFresherRole, parseExperience } from "@/lib/rules/experience";
import { parseLocations, sameArea } from "@/lib/rules/locations";
import { parseSalaryInr } from "@/lib/rules/salary";
import { canonicalSkill, findSkills, normaliseSkillList } from "@/lib/rules/skills";
import { cleanTitle, isGenericTitle, isNonEngineering, titleFit, titleGroups } from "@/lib/rules/titles";

const NOW = new Date("2026-11-30T12:00:00Z");
const months = (text: string) => mergedMonths(parseDateRanges(text, NOW).ranges);

describe("dates", () => {
  it.each<[string, number]>([
    ["Jan 2022 – Mar 2022", 3],
    ["January 2022 - march 2022", 3],
    ["Jan'22 to Mar’22", 3],
    ["Jan-22 until Mar-22", 3],
    ["01/2022 - 03/2022", 3],
    ["2022/01 – 2022/03", 3],
    ["03/04/2022 - 05/06/2022", 3],
    ["2021-2023", 24],
    ["2021 - Mar 2022", 9],
    ["Jan 2026 - Present", 11],
    ["Jan 2026 till date", 11],
    ["Sept 2026 - ongoing", 3],
    ["since Sep 2026", 3],
    ["Jan 2022 - Jun 2022, Apr 2022 - Dec 2022", 12],
    ["Jan 2022 - Feb 2022 and Jun 2022 - Jul 2022", 4],
    ["no dates here", 0],
  ])("%s → %i months", (text, expected) => {
    expect(months(text)).toBe(expected);
  });

  it.each(["Mar 2024 - Jan 2022", "Jan 2035 - Present", "1970 - 1975", "Jan 2022 - Dec 2040"])("rejects %s", (text) => {
    const result = parseDateRanges(text, NOW);
    expect(result.ranges).toEqual([]);
    expect(result.rejected).toHaveLength(1);
  });

  it("clips a future end to today and ignores impossible months", () => {
    expect(months("Jan 2026 - Dec 2027")).toBe(11);
    expect(parseDateRanges("Foo 2022 - Bar 2023", NOW).ranges.length).toBeLessThanOrEqual(1);
  });

  it("reads stated experience", () => {
    expect(statedYears("3.5+ years of experience")).toBe(3.5);
    expect(statedYears("Experience: 4 yrs")).toBe(4);
    expect(statedYears("5 years of professional software experience")).toBe(5);
    expect(statedYears("90 years of experience")).toBeNull();
    expect(statedYears("a 2 year bond")).toBeNull();
    expect(yearsFromMonths(43)).toBe(3.6);
  });
});

describe("experience requirements", () => {
  it.each<[string, number | null, number | null]>([
    ["2-5 years", 2, 5],
    ["2 to 5 yrs of experience", 2, 5],
    ["2–5 Years", 2, 5],
    ["3+ years", 3, null],
    ["minimum 3 years", 3, null],
    ["at least 2 yrs", 2, null],
    ["4 years and above", 4, null],
    ["5 years of hands-on experience", 5, null],
    ["Freshers welcome", 0, 1],
    ["0-1 yrs", 0, 1],
    ["Founded 10+ years ago", null, null],
    ["Established 15 years of service", null, null],
    ["5 years warranty", null, null],
    ["Senior Engineer", null, null],
    ["99+ years", null, null],
    ["5-2 years", null, null],
    ["We have 12+ years in business. You need 2-4 years of experience.", 2, 4],
  ])("%s", (text, min, max) => {
    expect(parseExperience(text)).toEqual({ min, max });
  });

  it("knows entry-level roles", () => {
    expect(isFresherRole({ min: 0, max: 2 })).toBe(true);
    expect(isFresherRole({ min: null, max: 1 })).toBe(true);
    expect(isFresherRole({ min: 2, max: 4 })).toBe(false);
    expect(isFresherRole({ min: null, max: null })).toBe(false);
  });
});

describe("salary", () => {
  it.each<[string, number | null, number | null]>([
    ["₹12L – ₹18L", 1_200_000, 1_800_000],
    ["12-18 Lacs P.A.", 1_200_000, 1_800_000],
    ["INR 50,000 per month", 600_000, 600_000],
    ["Rs. 8,00,000 - 12,00,000", 800_000, 1_200_000],
    ["18 LPA", 1_800_000, 1_800_000],
    ["1.2 Cr to 1.5 Cr", 12_000_000, 15_000_000],
    ["INR 50k - 70k monthly", 600_000, 840_000],
    ["$100,000", null, null],
    ["competitive", null, null],
    ["INR negotiable", null, null],
    ["₹500", null, null],
    ["20L - 10L", null, null],
  ])("%s", (label, min, max) => {
    expect(parseSalaryInr(label)).toEqual({ min, max });
  });
});

describe("locations", () => {
  it("maps aliases and regions", () => {
    expect(parseLocations(["Bangalore / Gurgaon", "Bombay"]).cities).toEqual(["Bengaluru", "Gurugram", "Mumbai"]);
    expect(parseLocations(["Navi Mumbai"]).cities).toEqual(["Navi Mumbai"]);
    expect(parseLocations(["Delhi NCR"]).cities).toContain("Noida");
    expect(parseLocations(["Atlantis"]).cities).toEqual([]);
  });

  it("detects remote, hybrid, anywhere and foreign-only", () => {
    expect(parseLocations(["Remote"]).remote).toBe(true);
    expect(parseLocations(["Work from home"]).remote).toBe(true);
    expect(parseLocations(["Hybrid - Pune (some remote)"]).remote).toBe(false);
    expect(parseLocations(["On-site, Pune"]).remote).toBe(false);
    expect(parseLocations(["Pune"]).remote).toBeNull();
    expect(parseLocations(["Pan-India"]).anywhere).toBe(true);
    expect(parseLocations(["Remote (US only)"]).foreignOnly).toBe(true);
    expect(parseLocations(["Remote - India"]).foreignOnly).toBe(false);
  });

  it("treats neighbours as one area", () => {
    expect(sameArea("Mumbai", "Navi Mumbai")).toBe(true);
    expect(sameArea("Thane", "Mumbai")).toBe(true);
    expect(sameArea("Pune", "Mumbai")).toBe(false);
  });
});

describe("skills", () => {
  const names = (text: string, listing = false) => findSkills(text, { listing }).map((s) => s.skill).sort();

  it("normalises aliases and versions", () => {
    expect(canonicalSkill(" ReactJS ")).toBe("react");
    expect(canonicalSkill("Python 3.11")).toBe("python");
    expect(canonicalSkill("Underwater basket weaving")).toBeNull();
    expect(normaliseSkillList(["React", "react.js", "Nope"])).toEqual(["react"]);
  });

  it("separates look-alikes", () => {
    expect(names("Java and JavaScript")).toEqual(["java", "javascript"]);
    expect(names("C, C++, C#", true)).toEqual(["c", "c#", "c++"]);
    expect(names("react native, Next.js, Vue 3, .NET.", true)).toEqual([".net", "next.js", "react native", "vue"]);
  });

  it("counts ambiguous names only where technologies are being listed", () => {
    expect(names("We go to market fast and express ourselves.")).toEqual([]);
    expect(names("Go, Rust", false)).toEqual([]);
    expect(names("Go, Rust", true)).toEqual(["go", "rust"]);
    expect(names("Python, Docker, Go and Kafka")).toEqual(["docker", "go", "kafka", "python"]);
  });

  it("handles negation and familiarity within a clause", () => {
    expect(findSkills("No experience in Java. Strong in Python.").map((s) => s.skill)).toEqual(["python"]);
    expect(findSkills("Familiar with Kafka but expert in Redis.")).toEqual([
      { skill: "kafka", level: "familiar", count: 1 },
      { skill: "redis", level: "core", count: 1 },
    ]);
    expect(findSkills("Basic Docker. Docker in production daily.")[0]).toEqual({ skill: "docker", level: "core", count: 2 });
  });
});

describe("titles", () => {
  it("cleans noise", () => {
    expect(cleanTitle("Urgent Hiring!! SDE 2 | Bangalore")).toBe("SDE 2");
    expect(cleanTitle("React Developer (Remote) - Pune")).toBe("React Developer");
    expect(cleanTitle("Pune")).toBe("Pune");
  });

  it("classifies", () => {
    expect(titleGroups("MERN Stack Developer")).toEqual(["Full Stack"]);
    expect(isGenericTitle("Software Developer")).toBe(true);
    expect(isGenericTitle("Frontend Developer")).toBe(false);
    expect(isNonEngineering("Sales Engineer")).toBe(true);
    expect(titleFit("Frontend Engineer", [])).toEqual({ points: 12, label: null });
    expect(titleFit("Technical Writer", ["Frontend Engineer"])).toEqual({ points: 0, label: null });
    expect(titleFit("Developer", ["Growth Hacker"]).points).toBe(22);
    expect(titleFit("Payments Specialist", ["Software Developer"]).points).toBe(0);
  });
});

import { describe, expect, it } from "vitest";

import { experienceLine, type ExperienceFacts } from "@/lib/experience-line";
import { TEMPLATE_VARIABLES } from "@/lib/templates";

const NOW = new Date("2026-11-30T12:00:00Z");
const base: ExperienceFacts = { headline: "Frontend Developer", experienceYears: 0, internshipMonths: 0, work: [], education: [] };
const intern = (company: string, period = "") => ({ title: "Software Intern", company, period });
const degree = (year: string, name = "B.Tech Computer Science") => ({ education: [{ degree: name, year }] });

describe("experience line", () => {
  it.each<[string, Partial<ExperienceFacts>, string]>([
    ["experienced", { experienceYears: 3 }, "a Frontend Developer with 3 years of experience"],
    ["one year", { experienceYears: 1, headline: "Engineer" }, "an Engineer with 1 year of experience"],
    ["no headline", { experienceYears: 2.4, headline: "" }, "with 2.4 years of experience"],
    ["internship", { internshipMonths: 6, work: [intern("Sample Works")] }, "with 6 months of internship experience at Sample Works"],
    ["two internships", { experienceYears: 0.4, internshipMonths: 15, work: [intern("Aco"), intern("Bco"), { title: "Developer", company: "Cco", period: "" }] }, "with 15 months of internship experience at Aco and Bco"],
    ["most recent first", { internshipMonths: 9, work: [intern("Old", "Jan 2023 - Mar 2023"), intern("New", "Jan 2025 - Jun 2025")] }, "with 9 months of internship experience at New and Old"],
    ["more than two", { internshipMonths: 12, work: [intern("Aco", "2022"), intern("Bco", "Jan 2024 - Apr 2024"), intern("Cco", "Jan 2025 - Apr 2025")] }, "with 12 months of internship experience at Cco, Bco and other internships"],
    ["same company twice", { internshipMonths: 8, work: [intern("Aco"), intern("Aco"), intern("Bco")] }, "with 8 months of internship experience at Aco and Bco"],
    ["internship, company unknown", { internshipMonths: 1 }, "with 1 month of internship experience"],
    ["recent graduate", degree("2026"), "a recent B.Tech Computer Science graduate"],
    ["student", degree("2027"), "a B.Tech Computer Science student"],
    ["older degree", degree("2019", "MBA"), "an MBA graduate"],
    ["year unknown", degree(""), "a B.Tech Computer Science graduate"],
    ["nothing to go on", { headline: "" }, "interested in this role"],
    ["experience unknown", { experienceYears: null, ...degree("2026") }, "a Frontend Developer"],
  ])("%s", (_name, facts, want) => {
    expect(experienceLine({ ...base, ...facts }, NOW)).toBe(want);
  });

  it("never says 0 years", () => {
    for (const years of [0, 0.2, 0.9]) {
      expect(experienceLine({ ...base, experienceYears: years }, NOW)).not.toMatch(/\b0(\.\d)? years?\b/);
    }
  });

  it("offers no variable that could carry skills into an email", () => {
    expect(TEMPLATE_VARIABLES.filter((v) => /skill|familiar|experience_years/.test(v))).toEqual([]);
  });
});

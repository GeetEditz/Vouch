import { describe, expect, it } from "vitest";

import { proposeDetails, storedResumeSchema, type Details } from "@/lib/resume/proposal";

const saved: Details = {
  basics: { fullName: "Asha Rao", headline: "Developer", experienceYears: 2, internshipMonths: 3 },
  background: { skills: ["react"], familiarSkills: ["go"], work: [{ title: "Dev", company: "Acme", period: "2024" }], education: [] },
  links: { linkedin: "https://linkedin.com/in/asha", github: "", portfolio: "" },
};

const empty = storedResumeSchema.parse({ fields: { links: {}, experienceYears: null } }).fields!;

describe("resume proposal", () => {
  it("changes nothing when the parser read nothing", () => {
    expect(proposeDetails(saved, empty)).toEqual(saved);
  });

  it("proposes what was read, keeping the user's own name", () => {
    const next = proposeDetails(saved, {
      ...empty,
      fullName: "ASHA R",
      headline: "Frontend Engineer",
      experienceYears: 99,
      internshipMonths: 8,
      skills: ["vue", "x".repeat(80)],
      familiarSkills: ["rust"],
      links: { linkedin: "linkedin.com/in/other", github: "https://github.com/asha", portfolio: "" },
    });
    expect(next.basics).toEqual({ fullName: "Asha Rao", headline: "Frontend Engineer", experienceYears: 60, internshipMonths: 8 });
    expect(next.background.skills).toEqual(["vue", "x".repeat(40)]);
    expect(next.background.familiarSkills).toEqual(["rust"]);
    expect(next.background.work).toEqual(saved.background.work);
    expect(next.links).toEqual({ ...saved.links, github: "https://github.com/asha" });
  });

  it("accepts a row from before parsing existed", () => {
    expect(storedResumeSchema.parse({ fileName: "cv.pdf" })).toMatchObject({ reviewed: false, missed: [] });
  });
});

describe("proposing talent details from the resume", () => {
  it("fills a phone and city that are empty, and never replaces what is typed", async () => {
    const { proposeTalent } = await import("@/lib/resume/proposal");
    const empty = { phone: "", currentLocation: "", currentCtc: "" };
    expect(proposeTalent(empty, { phone: "+919876543210", location: "Pune" })).toEqual({ phone: "+919876543210", currentLocation: "Pune", currentCtc: "" });
    const typed = { phone: "123", currentLocation: "Goa", currentCtc: "10" };
    expect(proposeTalent(typed, { phone: "+919876543210", location: "Pune" })).toEqual(typed);
  });
});

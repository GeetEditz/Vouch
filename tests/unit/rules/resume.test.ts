/** Cases from docs/rules/resume-parser-cases.md, against fictional resume text. */
import { describe, expect, it } from "vitest";

import { RESUMES } from "@/tests/fixtures/resumes";
import { MAX_CHARS, normaliseText, parseResumeText } from "@/lib/rules/resume";

const NOW = new Date("2026-11-30T12:00:00Z");
const parse = (text: string, links?: string[]) => parseResumeText(text, NOW, links);

it("has at least the 25 required samples", () => {
  expect(RESUMES.length).toBeGreaterThanOrEqual(25);
});

describe.each(RESUMES)("resume: $id", ({ text, expect: want }) => {
  const { status, fields } = parse(text);

  it("extracts what is there and nothing that isn't", () => {
    if (want.status) expect(status).toBe(want.status);
    for (const key of ["fullName", "headline", "email", "phone", "experienceYears", "internshipMonths"] as const) {
      if (want[key] !== undefined) expect(fields[key], key).toEqual(want[key]);
    }
    for (const key of ["linkedin", "github", "portfolio"] as const) {
      if (want[key] !== undefined) expect(fields.links[key], key).toBe(want[key]);
    }
    if (want.skills) expect(fields.skills).toEqual(expect.arrayContaining(want.skills));
    if (want.familiar) expect(fields.familiarSkills).toEqual(expect.arrayContaining(want.familiar));
    for (const skill of want.notSkills ?? []) {
      expect([...fields.skills, ...fields.familiarSkills], `${skill} should not be found`).not.toContain(skill);
    }
    if (want.companies) expect(fields.work.map((w) => w.company)).toEqual(expect.arrayContaining(want.companies));
    if (want.degrees !== undefined) expect(fields.education).toHaveLength(want.degrees);
  });

  it("matches its golden output", () => {
    expect(parse(text)).toMatchSnapshot();
  });
});

describe("robustness", () => {
  it("normalises PDF damage", () => {
    expect(normaliseText("ofﬁce work\r\nmicro-\nservices")).toBe("office work\nmicroservices");
  });

  it("reads only the first part of a very long document", () => {
    const long = `Asha Rao\nasha@example.com\nSkills\nReact\n${"Lorem ipsum dolor sit amet. ".repeat(4000)}\nExperience\nDeveloper, Zed, 2020 - 2021`;
    expect(long.length).toBeGreaterThan(MAX_CHARS);
    const result = parse(long);
    expect(result.status).toBe("partial");
    expect(result.missed[0]).toContain("long document");
  });

  it("uses link annotations and reports what it missed", () => {
    const result = parse(
      `Sam Roy\nsam@example.com\nHOBBY CORNER\nI like to collect old maps and read about their history in great detail every single weekend of the year.`,
      ["https://www.linkedin.com/in/sam-roy/", "https://github.com/samroy/project"],
    );
    expect(result.fields.links.linkedin).toBe("https://www.linkedin.com/in/sam-roy");
    expect(result.fields.links.github).toBe("https://github.com/samroy");
    expect(result.missed).toEqual(expect.arrayContaining(["skills", "experience", "section headings"]));
  });

  it("leaves the name empty rather than guessing", () => {
    expect(parse(`Resume\nsomeone@example.com\n9876543210\n${"Worked on many things across several teams. ".repeat(4)}`).fields.fullName).toBe("");
  });

  it("never throws on garbage", () => {
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const alphabet = "abc XYZ 019 \n\t•|-–—@./:,()[]{}#+&'’\u0000ﬁअ💥";
    for (let i = 0; i < 200; i++) {
      const text = Array.from({ length: Math.floor(random() * 1500) }, () => alphabet[Math.floor(random() * alphabet.length)]).join("");
      expect(() => parse(text)).not.toThrow();
    }
    for (const text of ["", "Skills\n".repeat(500), "2020 - ".repeat(500), "((((".repeat(1000)]) {
      expect(() => parse(text)).not.toThrow();
    }
  });
});

describe("education years", () => {
  it("reads years on their own line below the school", () => {
    const text = "Kiran Testwala\nkiran@example.com\n\nSKILLS\nReact, TypeScript, Node.js, PostgreSQL, Docker, Git\n\nEXPERIENCE\nFrontend Developer, Example Labs\nJan 2025 - Present\nBuilt dashboards and internal tools used by the whole company every day.\n\nEDUCATION\nB.Tech Computer Science\nExample Institute of Technology\n2020 - 2024\n";
    expect(parseResumeText(text, new Date("2026-11-30")).fields.education).toEqual([
      { degree: "B.Tech Computer Science", school: "Example Institute of Technology", year: "2024" },
    ]);
  });
});

describe("miss log input", () => {
  it("lists skill entries and logs only unknown single terms, never the name", async () => {
    const { unknownSkillTerms } = await import("@/lib/rules/misses");
    const result = parse(RESUMES[0]!.text.replace(/SKILLS/i, "SKILLS\nTools: Qiskit, React, kiran@x.com, built many things for a large team"));
    expect(unknownSkillTerms(result.skillEntries, [result.fields.fullName])).toContain("qiskit");
    expect(unknownSkillTerms(["React", "Asha Rao", "me@x.com", "+91 98765", "a very long sentence here"], ["Asha Rao"])).toEqual([]);
  });
});

describe("the city on a resume", () => {
  const body = "\n\nEXPERIENCE\nSoftware Developer | Acme | Jan 2022 - Present\n• Built things.\n\nSKILLS\nReact, TypeScript, Node.js\n\nEDUCATION\nB.Tech Computer Engineering, Some University, 2021";
  it("is read from the contact line", () => {
    expect(parse(`Asha Rao\nasha@example.com | +91 98765 43210 | Pune, Maharashtra${body}`).fields.location).toBe("Pune");
    expect(parse(`Asha Rao\nLocation: Navi Mumbai\nasha@example.com${body}`).fields.location).toBe("Navi Mumbai");
  });
  it("is left empty when no known city is named, and reported", () => {
    const result = parse(`Asha Rao\nasha@example.com | Springfield${body}`);
    expect(result.fields.location).toBe("");
    expect(result.missed).toContain("location");
  });
  it("ignores a city that appears only in a job, not the header", () => {
    expect(parse(`Asha Rao\nasha@example.com${body.replace("Acme", "Acme, Pune")}`).fields.location).toBe("");
  });
});

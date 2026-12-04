/** Cases from docs/rules/email-writer-cases.md. */
import { describe, expect, it } from "vitest";

import { experienceLine } from "@/lib/experience-line";
import { cleanCompany, cleanJobTitle, contactName, writeEmail, type EmailInput } from "@/lib/rules/email";
import { DEFAULT_TEMPLATES, OPT_OUT_LINE } from "@/lib/templates";

const values = {
  my_name: "Asha Rao",
  my_headline: "Frontend Developer",
  experience_line: "a Frontend Developer with 3 years of experience",
  job_title: "Frontend Engineer",
  company_name: "Northwind Labs",
  job_link: "https://careers.northwind.example/jobs/1?ref=a_b",
};

const input = (over: Partial<EmailInput> = {}): EmailInput => ({
  template: DEFAULT_TEMPLATES.referral,
  values,
  contact: { fullName: "Priya Iyer", title: "Software Engineer" },
  seed: "run-1",
  position: 0,
  ...over,
});

const bodyOf = (body: string, over: Partial<EmailInput> = {}) => writeEmail(input({ template: { subject: "Hi", body }, ...over }));

describe("names", () => {
  it.each<[string, string, string]>([
    ["N1 plain", "Priya Iyer", "Priya"],
    ["N2 honorific", "Dr. Anil Sharma", "Anil"],
    ["N2 two honorifics", "Prof. Dr. Meera Nair", "Meera"],
    ["N3 leading initial", "A. Sharma", "there"],
    ["N3 two initials", "K V Raman", "there"],
    ["N3 honorific and initial", "Dr. A. Sharma", "there"],
    ["N4 capitals", "PRIYA IYER", "Priya"],
    ["N4 lower case", "priya", "Priya"],
    ["N4 mixed stays", "DeSouza Mathew", "DeSouza"],
    ["N5 one word", "Prakash", "Prakash"],
    ["N6 suffix", "Priya Iyer, PMP", "Priya"],
    ["N6 pronouns", "Rahul (He/Him) Verma", "Rahul"],
    ["N6 emoji", "✨ Neha Kapoor", "Neha"],
    ["N7 hyphen", "Anne-Marie Dsouza", "Anne-Marie"],
    ["N7 apostrophe", "D'SOUZA Karan", "D'Souza"],
    ["N7 accents", "José Pereira", "José"],
    ["N7 Devanagari", "प्रिया अय्यर", "प्रिया"],
    ["N8 empty", "", "there"],
    ["N8 email", "priya@northwind.example", "there"],
    ["N8 company", "Northwind Technologies", "there"],
    ["N8 initials only", "A K", "there"],
    ["N8 digits", "User 4471", "there"],
  ])("%s", (_case, raw, first) => {
    expect(contactName(raw).first).toBe(first);
  });
});

describe("variables", () => {
  it("V1 fills the default template", () => {
    const email = writeEmail(input());
    expect(email.status).toBe("ready");
    expect(email.subject).toBe("Referral request — Frontend Engineer at Northwind Labs");
    expect(email.body).toContain("Hi Priya,");
    expect(email.body).toContain("I'm Asha Rao, a Frontend Developer with 3 years of experience.");
    expect(email.body).not.toMatch(/\{\{|\}\}/);
  });

  it.each(["{{salary}}", "{{my_experience_years}}", "{{Employee_Name}}"])("V2 blocks unknown %s", (variable) => {
    expect(bodyOf(`Hi ${variable}`).blockedBy[0]).toMatch(/^unknown variable/);
  });

  it.each(["my_name", "job_title", "company_name", "job_link"] as const)("V3 blocks a missing %s", (key) => {
    const email = writeEmail(input({ values: { ...values, [key]: "  " } }));
    expect(email.status).toBe("blocked");
    expect(email.blockedBy).toContain(`missing ${key}`);
  });

  it("V4 needs a headline only when the template uses it", () => {
    const noHeadline = { values: { ...values, my_headline: "" } };
    expect(writeEmail(input(noHeadline)).status).toBe("ready");
    expect(bodyOf("I'm a {{my_headline}}", noHeadline).blockedBy).toEqual(["missing my_headline"]);
  });

  it("V5 never says 0 years", () => {
    const line = experienceLine({ headline: "Developer", experienceYears: 0, internshipMonths: 6, work: [], education: [] });
    expect(writeEmail(input({ values: { ...values, experience_line: line } })).body).not.toMatch(/\b0 years?\b/);
  });

  it("V6 puts values in literally", () => {
    const email = writeEmail(input({ values: { ...values, my_name: "{{job_link}} {a|b}" } }));
    expect(email.status).toBe("ready");
    expect(email.body).toContain("{{job_link}} {a|b}");
  });

  it("V7 allows spaces inside braces", () => {
    expect(bodyOf("I am {{ my_name }}").body).toContain("I am Asha Rao");
  });

  it.each(["Hi {{my_name", "Hi my_name}}", "{{ {{my_name}}"])("V8 blocks unclosed %s", (body) => {
    expect(bodyOf(body).blockedBy).toContain("a variable is not closed");
  });

  it("V9 offers nothing that carries skills", () => {
    expect(bodyOf("I know {{familiar_skills}}").status).toBe("blocked");
  });
});

describe("vary wording", () => {
  const spin = (position: number, seed = "run-1") => bodyOf("{Hi|Hello|Hey} {{employee_first_name}}", { position, seed }).body.split(" ")[0];

  it("S1-S3 picks one, the same each time, and differs between colleagues", () => {
    expect(["Hi", "Hello", "Hey"]).toContain(spin(0));
    expect(spin(1)).toBe(spin(1));
    expect(new Set([spin(0), spin(1), spin(2)]).size).toBe(3);
  });

  it("S4 allows an empty option", () => {
    expect(["I really mean it", "I mean it"]).toContain(bodyOf("I {really |}mean it").body.split("\n")[0]);
  });

  it.each(["{a|{b|c}}", "{a|b", "a|b}"])("S5 blocks %s", (body) => {
    expect(bodyOf(body).blockedBy).toContain("wording choices have unbalanced or nested braces");
  });

  it("S6 leaves braces without a choice", () => {
    expect(bodyOf("{sic} and a | b").body).toContain("{sic} and a | b");
  });
});

describe("role lines", () => {
  const roleLines = { manager: "I'd value your view on the team.", recruiter: "Happy to share more details." };
  const forTitle = (title: string) => writeEmail(input({ contact: { fullName: "Priya Iyer", title }, roleLines })).body;

  it.each<[string, string, string | null]>([
    ["R1 manager", "Engineering Manager", roleLines.manager],
    ["R1 lead", "Tech Lead", roleLines.manager],
    ["R2 recruiter", "Technical Recruiter", roleLines.recruiter],
    ["R3 product manager", "Product Manager", null],
    ["R4 HR manager", "HR Manager", roleLines.recruiter],
    ["R5 no title", "", null],
  ])("%s", (_case, title, line) => {
    const body = forTitle(title);
    if (line) {
      expect(body).toContain(line);
      expect(body.indexOf(line)).toBeLessThan(body.indexOf("Thanks,"));
    } else {
      expect(body).not.toContain(roleLines.manager);
      expect(body).not.toContain(roleLines.recruiter);
    }
  });

  it("adds nothing when no line is written", () => {
    const email = writeEmail(input({ contact: { fullName: "Priya Iyer", title: "Engineering Manager" } }));
    expect(email.matched).toEqual([]);
  });
});

describe("subject and body", () => {
  it("B1 adds no opt-out line, but keeps one the person wrote themselves", () => {
    expect(writeEmail(input()).body).not.toContain(OPT_OUT_LINE);
    const already = bodyOf(`Hello\n\n${OPT_OUT_LINE}`).body;
    expect(already.split(OPT_OUT_LINE)).toHaveLength(2);
  });

  it("B2 removes line breaks that could add headers", () => {
    const email = writeEmail(input({ values: { ...values, company_name: "Northwind\r\nBcc: x@y.example" } }));
    expect(email.subject).not.toMatch(/[\r\n]/);
  });

  it("B3 shortens the job title, keeping the company", () => {
    const email = writeEmail(input({ values: { ...values, job_title: "Senior Frontend Engineer ".repeat(10) } }));
    expect(email.subject.length).toBeLessThanOrEqual(150);
    expect(email.subject).toContain("Northwind Labs");
    expect(email.subject).toContain("…");
  });

  it("B3 still cuts a subject that can't be shortened by the title", () => {
    const email = writeEmail(input({ template: { subject: "x".repeat(200), body: "Hello" } }));
    expect(email.subject).toHaveLength(150);
  });

  it("B4 blocks an empty subject or message", () => {
    expect(writeEmail(input({ template: { subject: " ", body: "  " } })).blockedBy).toEqual(["the subject is empty", "the message is empty"]);
  });

  it.each<[string, string]>([
    ["Urgent hiring!! SDE 2 | Bangalore | Req 4411", "SDE 2"],
    ["Hiring for Backend Engineer - Job ID: 9921", "Backend Engineer"],
    ["Frontend Engineer", "Frontend Engineer"],
    ["!!!", ""],
    ["Associate SDE- Pune", "Associate SDE"],
    ["Software Engineer - Pune, India", "Software Engineer"],
    ["Backend Engineer (Remote)", "Backend Engineer"],
    ["Analyst, Bengaluru", "Analyst"],
    ["Engineer - Backend", "Engineer - Backend"],
    ["Full-Stack Developer", "Full-Stack Developer"],
    ["Remote", "Remote"],
  ])("B5 cleans %s", (raw, clean) => {
    expect(cleanJobTitle(raw)).toBe(clean);
  });

  it.each<[string, string]>([
    ["Acme Pvt Ltd", "Acme"],
    ["Acme Private Limited", "Acme"],
    ["Acme, Inc.", "Acme"],
    ["Incredible Co", "Incredible Co"],
  ])("B6 drops the suffix of %s", (raw, clean) => {
    expect(cleanCompany(raw)).toBe(clean);
  });

  it("B7 places the link unchanged", () => {
    expect(writeEmail(input()).body).toContain(`Job link: ${values.job_link}\n`);
  });

  it("B8 keeps special characters as plain text", () => {
    const email = writeEmail(input({ values: { ...values, company_name: "R&D <Labs> 🚀 $1" } }));
    expect(email.body).toContain("R&D <Labs> 🚀 $1");
  });

  it("B10 collapses blank lines", () => {
    expect(bodyOf("a  \n\n\n\nb").body.startsWith("a\n\nb")).toBe(true);
  });

  it("B11 blocks an over-long message", () => {
    expect(bodyOf("word ".repeat(500)).blockedBy).toContain("the message is too long for a referral request");
  });

  it("B12 allows a template without the job link", () => {
    expect(bodyOf("Hello {{employee_first_name}}", { values: { ...values, job_link: "" } }).status).toBe("ready");
  });
});

describe("follow-ups", () => {
  const followUp = (replyTo: string) => writeEmail(input({ template: DEFAULT_TEMPLATES.followup, replyTo, roleLines: { manager: "Line." }, contact: { fullName: "Priya Iyer", title: "Manager" } }));

  it("F1 stays in the thread with one Re:", () => {
    expect(followUp("Referral request").subject).toBe("Re: Referral request");
    expect(followUp("Re: re: Referral request").subject).toBe("Re: Referral request");
    expect(followUp("  ").blockedBy).toContain("the first email has no subject");
  });

  it("F2-F3 greets the same way and adds no role line", () => {
    const email = followUp("Referral request");
    expect(email.body).toContain("Hello Priya,");
    expect(email.body).not.toContain("Line.");
    expect(email.body).not.toContain(OPT_OUT_LINE);
  });
});

describe("golden output and fuzzing", () => {
  const situations = {
    experienced: { experienceYears: 3, internshipMonths: 0 },
    interns: { experienceYears: 0, internshipMonths: 9 },
    graduate: { experienceYears: 0, internshipMonths: 0 },
  };

  it.each(Object.entries(situations))("%s", (_name, facts) => {
    const line = experienceLine(
      { headline: "Developer", ...facts, work: [{ title: "Intern", company: "Sample Works", period: "2025" }], education: [{ degree: "B.Tech", year: "2026" }] },
      new Date("2026-11-30"),
    );
    expect(writeEmail(input({ values: { ...values, experience_line: line } }))).toMatchSnapshot();
  });

  it("never throws on garbage", () => {
    const alphabet = ["{", "}", "|", "{{", "}}", " ", "\n", "a", "Dr.", "@", "🚀", "_", "1", ".", ",", "(", ")", "re:"];
    let state = 12345;
    const random = (n: number) => (state = (state * 1103515245 + 12345) % 2147483648) % n;
    const junk = () => Array.from({ length: random(40) }, () => alphabet[random(alphabet.length)]).join("");
    for (let i = 0; i < 500; i++) {
      const email = writeEmail(
        input({ template: { subject: junk(), body: junk() }, contact: { fullName: junk(), title: junk() }, values: { ...values, job_title: junk() }, replyTo: i % 2 ? junk() : undefined }),
      );
      expect(["ready", "blocked"]).toContain(email.status);
    }
  });
});

describe("the stock email is worded differently for colleagues", () => {
  const four = [0, 1, 2, 3].map((position) => writeEmail(input({ position })));

  it("gives each of four contacts a different middle", () => {
    expect(new Set(four.map((email) => email.body.split("\n\n")[1])).size).toBe(4);
    for (const email of four) {
      expect(email.status).toBe("ready");
      expect(email.body).not.toMatch(/[{}|]/);
      expect(email.body).not.toContain(OPT_OUT_LINE);
    }
  });

  it("is the same every time for the same contact", () => {
    expect(writeEmail(input({ position: 2 })).body).toBe(four[2]!.body);
  });

  it("leaves a template the user has edited exactly as written", () => {
    const template = { subject: "Hi", body: "Dear {{employee_first_name}}, please refer me." };
    expect(writeEmail(input({ template, position: 3 })).body).toMatch(/^Dear .+, please refer me\./);
  });
});

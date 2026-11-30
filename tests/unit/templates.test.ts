import { describe, expect, it } from "vitest";

import { searchTerm, withParams } from "@/lib/query";
import { renderTemplate, spin, unknownVariables } from "@/lib/template-render";
import { DEFAULT_TEMPLATES, type TemplateVariable } from "@/lib/templates";

const values: Record<TemplateVariable, string> = {
  employee_name: "Priya Iyer",
  employee_first_name: "Priya",
  job_title: "Frontend Engineer",
  company_name: "Northwind Labs",
  job_link: "https://careers.northwind.example/jobs/1",
  my_name: "Aarav Sharma",
  my_headline: "Frontend Engineer",
  experience_line: "a Frontend Engineer with 3 years of experience",
};

describe("template rendering", () => {
  it("fills every variable in the default templates", () => {
    for (const template of Object.values(DEFAULT_TEMPLATES)) {
      const out = renderTemplate(`${template.subject}\n${template.body}`, values);
      expect(out).not.toMatch(/\{\{|\}\}/);
      expect(out).toContain("Frontend Engineer");
    }
  });

  it("flags and preserves unknown variables", () => {
    expect(unknownVariables("Hi {{employee_first_name}}, {{salary}} {{ salary }}")).toEqual(["salary"]);
    expect(renderTemplate("{{salary}}", values)).toBe("{{salary}}");
  });

  it("applies spintax without touching variables", () => {
    expect(spin("{Hi|Hello} there", () => 1)).toBe("Hello there");
    expect(renderTemplate("{Hi|Hey} {{employee_first_name}}", values, () => 1)).toBe("Hey Priya");
  });

  it("does not re-expand values that look like variables", () => {
    expect(renderTemplate("{{my_name}}", { ...values, my_name: "{{job_link}}" })).toBe("{{job_link}}");
  });
});

describe("query helpers", () => {
  it("strips filter syntax from search terms", () => {
    expect(searchTerm('a,b)or(id.eq.1"%*\\')).toBe("a b or id.eq.1");
    expect(searchTerm("C++ & .NET")).toBe("C++ & .NET");
  });

  it("adds and removes params", () => {
    expect(withParams("a=1&b=2", { a: null, c: "3" })).toBe("?b=2&c=3");
    expect(withParams("a=1", { a: "" })).toBe("");
  });
});

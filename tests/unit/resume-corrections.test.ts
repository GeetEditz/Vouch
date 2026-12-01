import { describe, expect, it } from "vitest";

import { fieldsChanged } from "@/lib/resume-corrections";

describe("counting corrections to a read resume", () => {
  it("counts changed fields that were read, and nothing else", () => {
    const read = { fullName: "Asha", headline: "Dev", skills: ["java"] };
    expect(fieldsChanged(read, { fullName: "Asha", headline: "Developer", skills: ["java", "c"], experienceYears: 1 })).toBe(2);
    expect(fieldsChanged(read, read)).toBe(0);
    expect(fieldsChanged(undefined, { fullName: "A" })).toBe(0);
  });
});

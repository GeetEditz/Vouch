import { describe, expect, it } from "vitest";

import { learningUntil } from "@/lib/learning";

describe("the first week after connecting Gmail", () => {
  const now = new Date("2026-12-10T00:00:00Z");
  it("ends seven days after connecting", () => {
    expect(learningUntil("2026-12-05T00:00:00Z", now)).toBe("2026-12-12T00:00:00.000Z");
    expect(learningUntil("2026-12-01T00:00:00Z", now)).toBeNull();
    expect(learningUntil(null, now)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import { tooManyBounces } from "@/lib/safety";

const sends = (total: number, bounced: number) => Array.from({ length: total }, (_, i) => ({ bounced: i < bounced }));

describe("pausing on bounces", () => {
  it.each<[number, number, boolean]>([
    [0, 0, false],
    [5, 1, false],
    [5, 2, true],
    [50, 2, false],
    [50, 3, true],
    [40, 2, false],
    [39, 2, true],
  ])("with %i sends and %i bounces", (total, bounced, pause) => {
    expect(tooManyBounces(sends(total, bounced))).toBe(pause);
  });

  it("looks only at the last 50", () => {
    expect(tooManyBounces([...sends(50, 0), ...sends(10, 10)])).toBe(false);
  });
});

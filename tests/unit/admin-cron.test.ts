import { describe, expect, it } from "vitest";

import { nextRun } from "@/lib/admin/cron";

const at = new Date("2026-12-03T16:07:30Z");
const next = (schedule: string) => nextRun(schedule, at)?.toISOString() ?? null;

describe("next scheduled run", () => {
  it("reads the schedules Vouch uses", () => {
    expect(next("0 */4 * * *")).toBe("2026-12-03T20:00:00.000Z");
    expect(next("16 */4 * * *")).toBe("2026-12-03T16:16:00.000Z");
    expect(next("4 */2 * * *")).toBe("2026-12-03T18:04:00.000Z");
    expect(next("*/15 * * * *")).toBe("2026-12-03T16:15:00.000Z");
    expect(next("* * * * *")).toBe("2026-12-03T16:08:00.000Z");
    expect(next("30-55/5 22 * * *")).toBe("2026-12-03T22:30:00.000Z");
    expect(next("5,35 * * * *")).toBe("2026-12-03T16:35:00.000Z");
  });

  it("respects weekdays", () => {
    // 2026-12-03 is a Thursday; 1 is Monday.
    expect(next("0 9 * * 1")).toBe("2026-12-07T09:00:00.000Z");
  });

  it("refuses what it can't read", () => {
    expect(next("30 seconds")).toBeNull();
    expect(next("61 * * * *")).toBeNull();
  });
});

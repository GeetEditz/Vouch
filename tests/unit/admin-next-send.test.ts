import { describe, expect, it } from "vitest";

import { earliestSend } from "@/lib/admin/next-send";

const rules = { timezone: "Asia/Kolkata", windowStart: "09:00", windowEnd: "19:00", weekdaysOnly: true };
// 2026-12-03 is a Thursday. 13:37 UTC is 19:07 in India.
const thursdayEvening = new Date("2026-12-03T13:37:00Z");

describe("when a queued email can leave", () => {
  it("waits for the next morning after the window closes", () => {
    expect(earliestSend("2026-12-03T13:37:00Z", thursdayEvening, rules)?.toISOString()).toBe("2026-12-04T03:30:00.000Z");
  });

  it("is now when the window is open and it is due", () => {
    const noon = new Date("2026-12-03T06:30:00Z");
    expect(earliestSend("2026-12-03T06:00:00Z", noon, rules)?.toISOString()).toBe(noon.toISOString());
  });

  it("waits for its own time when that is later", () => {
    expect(earliestSend("2026-12-03T08:00:00Z", new Date("2026-12-03T06:30:00Z"), rules)?.toISOString()).toBe("2026-12-03T08:00:00.000Z");
  });

  it("skips the weekend", () => {
    const fridayNight = new Date("2026-12-04T15:00:00Z");
    expect(earliestSend(null, fridayNight, rules)?.toISOString()).toBe("2026-12-07T03:30:00.000Z");
  });

  it("gives up on a timezone it can't read", () => {
    expect(earliestSend(null, thursdayEvening, { ...rules, timezone: "Not/AZone" })).toBeNull();
  });
});

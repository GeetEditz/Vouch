/** Scoring must keep agreeing with the hand-labelled sets (docs/rules/match-calibration.md). */
import { describe, expect, it } from "vitest";

import { matchJob } from "@/lib/rules/matcher";
import { band, FITTED, HOLDOUT, NOW, PROFILES, type Label } from "@/tests/fixtures/match-calibration";

const score = (pairs: typeof FITTED) =>
  pairs.map((pair) => {
    const match = matchJob(PROFILES[pair.profile], pair.job, NOW);
    return { ...pair, score: match.eligible ? match.score : 0 };
  });

// Floors at the level measured. Raise them, don't lower them.
const SETS = [
  { name: "fitted set", results: score(FITTED), size: 180, floor: { all: 163, good: 7, ok: 7, bad: 149 } },
  { name: "holdout", results: score(HOLDOUT), size: 120, floor: { all: 109, good: 1, ok: 4, bad: 104 } },
];

describe.each(SETS)("match calibration: $name", ({ results, size, floor }) => {
  const agreeing = (label?: Label) =>
    results.filter((r) => band(r.score) === r.label && (!label || r.label === label)).length;

  it("has every pair", () => {
    expect(results).toHaveLength(size);
  });

  it("agrees with the labels overall and in each class", () => {
    expect(agreeing()).toBeGreaterThanOrEqual(floor.all);
    expect(agreeing("good")).toBeGreaterThanOrEqual(floor.good);
    expect(agreeing("ok")).toBeGreaterThanOrEqual(floor.ok);
    expect(agreeing("bad")).toBeGreaterThanOrEqual(floor.bad);
  });

  // A bad job emailed is worse than a good job missed.
  it("never scores a bad pair 70 or more", () => {
    expect(results.filter((r) => r.label === "bad" && r.score >= 70).map((r) => r.id)).toEqual([]);
  });
});

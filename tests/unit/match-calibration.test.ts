/** Scoring must keep agreeing with the hand-labelled set (docs/rules/match-calibration.md). */
import { describe, expect, it } from "vitest";

import { matchJob } from "@/lib/rules/matcher";
import { band, NOW, PAIRS, PROFILES, type Label } from "@/tests/fixtures/match-calibration";

const results = PAIRS.map((pair) => {
  const match = matchJob(PROFILES[pair.profile], pair.job, NOW);
  return { ...pair, predicted: band(match.eligible ? match.score : 0) };
});
const agreeing = (label?: Label) => results.filter((r) => r.predicted === r.label && (!label || r.label === label)).length;

describe("match calibration", () => {
  it("covers 60 postings and three candidates", () => {
    expect(results).toHaveLength(180);
  });

  // These are floors at the level measured when calibrated. Raise them, don't lower them.
  it("agrees with the labels overall and in each class", () => {
    expect(agreeing()).toBeGreaterThanOrEqual(164);
    expect(agreeing("good")).toBeGreaterThanOrEqual(9);
    expect(agreeing("ok")).toBeGreaterThanOrEqual(6);
    expect(agreeing("bad")).toBeGreaterThanOrEqual(149);
  });

  it("never calls a job good when it was labelled bad by more than a few", () => {
    expect(results.filter((r) => r.label === "bad" && r.predicted === "good").length).toBeLessThanOrEqual(3);
  });
});

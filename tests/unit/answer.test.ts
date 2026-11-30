/** When an auto-reply is drafted, held or queued. Wording is tested with the writer. */
import { describe, expect, it } from "vitest";

import { classify } from "@/lib/rules/classify";
import { autoReplySchema } from "@/lib/settings";
import { draftAnswer, releaseAnswer, type AnswerInput } from "@/supabase/functions/_shared/gmail/answer";

const NOW = new Date("2026-12-20T06:00:00Z");
const read = (text: string) => classify({ from: "p@n.example", subject: "Re: x", text, attachments: 0 }, { contactEmail: "p@n.example", companyDomain: "n.example" }, NOW);

const input = (over: Partial<AnswerInput> = {}): AnswerInput => ({
  classification: read("What is your notice period?"),
  settings: autoReplySchema.parse({}),
  values: { myName: "Asha Rao", contactName: "Priya", companyName: "Northwind", jobTitle: "SDE", jobLink: "https://n.example/j", currentCtc: "", expectedCtc: "", noticePeriod: "30 days", currentLocation: "Pune", openToRelocation: true, phone: "", availability: "" },
  answered: [],
  repliesSoFar: 0,
  userReplied: false,
  resumeAvailable: true,
  jobClosed: false,
  connectedAt: "2026-12-01T00:00:00Z",
  receivedAt: "2026-12-20T05:00:00Z",
  ...over,
});

describe("drafting an auto-reply", () => {
  it("waits the chosen delay when everything is clear", () => {
    expect(draftAnswer(input(), NOW)).toMatchObject({ status: "pending", sendAfter: "2026-12-20T07:00:00.000Z", reasons: [] });
  });

  it.each<[string, Partial<AnswerInput>, string]>([
    ["in the first week", { connectedAt: "2026-12-18T00:00:00Z" }, "first week"],
    ["after several automatic replies", { repliesSoFar: 3 }, "several automatic replies"],
    ["when the job closed", { jobClosed: true }, "closed"],
  ])("holds it %s", (_when, over, reason) => {
    const answer = draftAnswer(input(over), NOW)!;
    expect(answer).toMatchObject({ status: "needs_user", sendAfter: null });
    expect(answer.reasons.join()).toContain(reason);
  });

  it.each<[string, Partial<AnswerInput>]>([
    ["you already answered", { userReplied: true }],
    ["the reply is a no", { classification: read("No openings right now.") }],
    ["there is nothing to answer", { classification: read("I've referred you.") }],
  ])("writes nothing when %s", (_when, over) => {
    expect(draftAnswer(input(over), NOW)).toBeNull();
  });
});

describe("when the delay ends", () => {
  const state = { sendingOn: true, userReplied: false, jobClosed: false, newerMessage: false };

  it("queues only when nothing changed and sending is on", () => {
    expect(releaseAnswer(state)).toEqual({ action: "queue" });
    expect(releaseAnswer({ ...state, userReplied: true })).toEqual({ action: "skip" });
    for (const over of [{ sendingOn: false }, { jobClosed: true }, { newerMessage: true }]) {
      expect(releaseAnswer({ ...state, ...over }).action).toBe("hold");
    }
  });
});

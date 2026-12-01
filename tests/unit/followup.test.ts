import { describe, expect, it } from "vitest";

import { getMessageId } from "@/supabase/functions/_shared/gmail/api";
import { nextFollowUp, type SentEmail } from "@/supabase/functions/_shared/gmail/followup";

const rules = { enabled: true, afterDays: 2, maxPerContact: 2 };
const sent = (over: Partial<SentEmail> = {}): SentEmail => ({ kind: "referral", followupIndex: 0, sentAt: "2026-12-01T10:00:00Z", ...over });

describe("planning follow-ups", () => {
  it("follows a referral after the chosen days", () => {
    expect(nextFollowUp(sent(), rules, 2)).toEqual({ index: 1, scheduledFor: "2026-12-03T10:00:00.000Z" });
    expect(nextFollowUp(sent({ kind: "followup", followupIndex: 1 }), rules, 2)?.index).toBe(2);
  });

  it.each<[string, Partial<SentEmail>, Partial<typeof rules>, number]>([
    ["they are off", {}, { enabled: false }, 2],
    ["the plan allows none", {}, {}, 0],
    ["the plan allows only one", { kind: "followup", followupIndex: 1 }, {}, 1],
    ["the user chose only one", { kind: "followup", followupIndex: 1 }, { maxPerContact: 1 }, 2],
    ["two have gone", { kind: "followup", followupIndex: 2 }, { maxPerContact: 5 }, 9],
    ["it was an auto-reply", { kind: "auto_reply" }, {}, 2],
  ])("plans none when %s", (_why, over, change, planMax) => {
    expect(nextFollowUp(sent(over), { ...rules, ...change }, planMax)).toBeNull();
  });
});

describe("threading", () => {
  const respond = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

  it("reads the Message-ID, and shrugs off failure", async () => {
    expect(await getMessageId("t", "m", respond(200, { payload: { headers: [{ name: "Message-Id", value: "<x@mail>" }] } }))).toBe("<x@mail>");
    expect(await getMessageId("t", "m", respond(404, {}))).toBe("");
    expect(await getMessageId("t", "m", (async () => Promise.reject(new Error("down"))) as typeof fetch)).toBe("");
  });
});

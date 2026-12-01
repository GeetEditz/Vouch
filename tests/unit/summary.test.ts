import { describe, expect, it } from "vitest";

import { sendSummaries, type Summary } from "@/supabase/functions/_shared/gmail/summary";

const summary = (over: Partial<Summary> = {}): Summary => ({ notificationId: "n1", userId: "u", address: "asha@example.com", name: "Asha Rao", body: "Runs: 1.", wanted: true, ...over });

function setup(options: { claimed?: boolean; fail?: boolean } = {}) {
  const sent: string[] = [];
  const claims: string[] = [];
  const run = (...items: Summary[]) =>
    sendSummaries(
      items,
      { claim: async (id) => (claims.push(id), options.claimed ?? true) },
      {
        token: async () => "t",
        send: async (_t, raw) => {
          if (options.fail) throw new Error("no");
          sent.push(Buffer.from(raw, "base64url").toString());
        },
      },
      "https://app.example",
    );
  return { run, sent, claims };
}

describe("the summary email", () => {
  it("goes only to the user's own address", async () => {
    const { run, sent } = setup();
    expect(await run(summary())).toBe(1);
    expect(sent[0]).toContain('From: "Vouch" <asha@example.com>');
    expect(sent[0]).toContain("To: <asha@example.com>");
  });

  it("is claimed before sending and never repeated", async () => {
    const taken = setup({ claimed: false });
    expect(await taken.run(summary())).toBe(0);
    expect(taken.sent).toEqual([]);
    const failing = setup({ fail: true });
    expect(await failing.run(summary(), summary({ notificationId: "n2" }))).toBe(0);
    expect(failing.claims).toEqual(["n1", "n2"]);
  });

  it("is not sent to people who didn't ask", async () => {
    const { run, sent, claims } = setup();
    expect(await run(summary({ wanted: false }))).toBe(0);
    expect(sent).toEqual([]);
    expect(claims).toEqual(["n1"]);
  });
});

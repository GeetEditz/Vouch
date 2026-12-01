/** Tokens, messages, sending windows and the send decision. No network. */
import { describe, expect, it } from "vitest";

import { accessToken, consentUrl, exchangeCode, GmailError, sendMessage } from "@/supabase/functions/_shared/gmail/api";
import { decryptToken, encryptToken } from "@/supabase/functions/_shared/gmail/crypto";
import { buildMime, toRaw } from "@/supabase/functions/_shared/gmail/mime";
import { sendOne, type Mailer, type OutboxEmail, type OutboxStore } from "@/supabase/functions/_shared/gmail/send";
import { gapMinutes, inWindow, mayLeave, type SendRules } from "@/supabase/functions/_shared/gmail/window";
import type { Liveness } from "@/supabase/functions/_shared/jobs/verify";

const KEY = Buffer.alloc(32, 7).toString("base64");

describe("stored tokens", () => {
  it("round-trips only for its owner, and never as plain text", async () => {
    const stored = await encryptToken("refresh-token", KEY, "user-a");
    expect(stored).not.toContain("refresh-token");
    expect(await decryptToken(stored, KEY, "user-a")).toBe("refresh-token");
    await expect(decryptToken(stored, KEY, "user-b")).rejects.toThrow();
    await expect(decryptToken(`${stored.slice(0, -4)}AAAA`, KEY, "user-a")).rejects.toThrow();
    await expect(decryptToken("plain", KEY, "user-a")).rejects.toThrow("Unreadable");
    await expect(encryptToken("x", Buffer.alloc(8).toString("base64"), "a")).rejects.toThrow("32 bytes");
  });
});

describe("the message", () => {
  const base = { from: { name: "Asha Rao", email: "asha@example.com" }, to: "priya@northwind.example", subject: "Referral — SDE", body: "Hi Priya,\n\nThanks" };
  const decoded = (mime: string) => Buffer.from(mime.split("\r\n\r\n")[1]!.replace(/\r\n/g, ""), "base64").toString();

  it("encodes non-ASCII headers and the body", () => {
    const mime = buildMime(base);
    expect(mime).toContain('From: "Asha Rao" <asha@example.com>');
    expect(mime).toMatch(/Subject: =\?UTF-8\?B\?/);
    expect(decoded(mime)).toBe("Hi Priya,\r\n\r\nThanks");
    expect(toRaw(mime)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("cannot be used to add headers or extra recipients", () => {
    const mime = buildMime({ ...base, subject: "Hi\r\nBcc: x@evil.example", from: { name: "A\r\nCc: y@evil.example", email: "asha@example.com" } });
    expect(mime.split("\r\n").filter((line) => /^(Bcc|Cc):/i.test(line))).toEqual([]);
    expect(() => buildMime({ ...base, to: "a@x.example, b@y.example" })).toThrow();
    expect(() => buildMime({ ...base, to: "a@x.example\r\nBcc: b@y.example" })).toThrow();
  });

  it("attaches the resume and threads a follow-up", () => {
    const mime = buildMime({ ...base, inReplyTo: "<id@mail>", attachment: { filename: "résumé \"x\".pdf", contentType: "application/pdf", bytes: new Uint8Array([37, 80, 68, 70]) } }, "B");
    expect(mime).toContain("In-Reply-To: <id@mail>");
    expect(mime).toContain('filename="r_sum_ _x_.pdf"');
    expect(mime).toContain("JVBERg==");
    expect(mime.trimEnd().endsWith("--B--")).toBe(true);
  });
});

const rules: SendRules = { timezone: "Asia/Kolkata", windowStart: "09:00", windowEnd: "19:00", weekdaysOnly: true };
const MONDAY_10 = new Date("2026-11-30T04:30:00Z");

describe("the sending window", () => {
  it.each<[string, string, boolean]>([
    ["Monday 10:00", "2026-11-30T04:30:00Z", true],
    ["Monday 08:59", "2026-11-30T03:29:00Z", false],
    ["Monday 19:00", "2026-11-30T13:30:00Z", false],
    ["Saturday noon", "2026-12-05T06:30:00Z", false],
  ])("%s", (_when, at, open) => {
    expect(inWindow(new Date(at), rules)).toBe(open);
  });

  it("stays shut for an unknown timezone", () => {
    expect(inWindow(MONDAY_10, { ...rules, timezone: "Nowhere/City" })).toBe(false);
  });

  it("leaves 2 to 6 minutes between emails", () => {
    const gaps = new Set(Array.from({ length: 50 }, (_, i) => gapMinutes(`email-${i}`)));
    expect(Math.min(...gaps)).toBe(2);
    expect(Math.max(...gaps)).toBe(6);
    const ago = (m: number) => new Date(MONDAY_10.getTime() - m * 60_000).toISOString();
    expect(mayLeave(MONDAY_10, rules, ago(1), "e")).toBe(false);
    expect(mayLeave(MONDAY_10, rules, ago(7), "e")).toBe(true);
    expect(mayLeave(MONDAY_10, rules, null, "e")).toBe(true);
  });
});

describe("sending one email", () => {
  const email: OutboxEmail = {
    id: "e1", userId: "u", runId: "r", kind: "referral", to: "priya@northwind.example", subject: "Hi", body: "Hello", threadId: null, inReplyTo: null,
    from: { name: "Asha", email: "asha@example.com" }, rules, dailyCap: 10, lastSentAt: null,
    job: { id: "j", source: "greenhouse", externalId: "1", url: null, board: null, expiresAt: null, isDemo: false },
    jobVerifiedAt: MONDAY_10.toISOString(),
  };

  function setup(options: { capLeft?: boolean; tokenError?: GmailError; sendError?: Error; live?: Liveness } = {}) {
    const log: string[] = [];
    const note = (entry: string) => async () => void log.push(entry);
    const store: OutboxStore = {
      release: note("release"),
      reserve: async () => (log.push("reserve"), options.capLeft ?? true),
      attachment: async () => undefined,
      sent: note("sent"),
      failed: async (_e, reason) => void log.push(`failed: ${reason}`),
      cancelRun: note("cancel run"),
      expireAccount: note("expire"),
      pauseSending: note("pause"),
      markLive: note("live"),
      markClosed: note("closed"),
    };
    const mailer: Mailer = {
      token: async () => {
        if (options.tokenError) throw options.tokenError;
        return "access";
      },
      send: async () => {
        if (options.sendError) throw options.sendError;
        log.push("gmail");
        return { messageId: "m", threadId: "t" };
      },
    };
    const run = (over: Partial<OutboxEmail> = {}, now = MONDAY_10) => sendOne({ ...email, ...over }, store, mailer, async () => options.live ?? "live", now);
    return { run, log };
  }

  it("counts against the cap before sending", async () => {
    const { run, log } = setup();
    expect(await run()).toBe("sent");
    expect(log).toEqual(["reserve", "gmail", "sent"]);
  });

  it.each<[string, Parameters<typeof setup>[0], Partial<OutboxEmail>, string, string[]]>([
    ["today's cap is reached", { capLeft: false }, {}, "waiting", ["reserve", "release"]],
    ["access has expired", { tokenError: new GmailError("auth", "x") }, {}, "waiting", ["expire", "release"]],
    ["the job closed", { live: "closed" }, { jobVerifiedAt: null }, "cancelled", ["closed", "cancel run"]],
    ["the job can't be confirmed", { live: "unknown" }, { jobVerifiedAt: null }, "waiting", ["release"]],
    ["it was sent too recently", {}, { lastSentAt: MONDAY_10.toISOString() }, "waiting", ["release"]],
  ])("does not send when %s", async (_why, options, over, outcome, expected) => {
    const { run, log } = setup(options);
    expect(await run(over)).toBe(outcome);
    expect(log).toEqual(expected);
    expect(log).not.toContain("gmail");
  });

  it("does not send outside the window", async () => {
    const { run, log } = setup();
    expect(await run({}, new Date("2026-11-30T20:00:00Z"))).toBe("waiting");
    expect(log).toEqual(["release"]);
  });

  it.each<[string, Error, string, string]>([
    ["Gmail's limit", new GmailError("limit", "x"), "waiting", "pause"],
    ["expired access", new GmailError("auth", "x"), "waiting", "expire"],
    ["an unknown outcome", new GmailError("unknown", "may or may not"), "failed", "failed: may or may not"],
    ["a crash mid-send", new Error("boom"), "failed", "failed: Delivery unknown. Check your Sent folder."],
  ])("never retries by itself after %s", async (_why, sendError, outcome, entry) => {
    const { run, log } = setup({ sendError });
    expect(await run()).toBe(outcome);
    expect(log).toContain(entry);
  });

  it("drops an auto-reply that has waited more than a day", async () => {
    const { run, log } = setup();
    expect(await run({ kind: "auto_reply", scheduledFor: "2026-11-28T00:00:00Z" })).toBe("failed");
    expect(log).toEqual(["failed: This reply waited more than a day, so it wasn’t sent."]);
  });

  it("drops a follow-up that has waited more than a week", async () => {
    const { run, log } = setup();
    expect(await run({ kind: "followup", scheduledFor: "2026-11-20T00:00:00Z" })).toBe("failed");
    expect(log).toEqual(["failed: This follow-up waited more than a week, so it wasn’t sent."]);
  });

  it("fails an email that cannot be built, without using the cap", async () => {
    const { run, log } = setup();
    expect(await run({ to: "not-an-address" })).toBe("failed");
    expect(log).toEqual(["failed: That is not a single email address"]);
  });
});

describe("why Gmail refused", () => {
  const refuse = (error: unknown) => sendMessage("t", "raw", null, (async () => new Response(JSON.stringify({ error }), { status: 403 })) as typeof fetch);

  it.each<[string, unknown, string, string]>([
    ["the API is off", { errors: [{ reason: "accessNotConfigured" }] }, "limit", "Gmail API is switched off"],
    ["the API is off (newer form)", { details: [{ reason: "SERVICE_DISABLED" }] }, "limit", "switched off"],
    ["sending wasn't allowed", { errors: [{ reason: "insufficientPermissions" }] }, "auth", "allow sending"],
    ["a limit", { errors: [{ reason: "userRateLimitExceeded" }] }, "limit", "sending limit"],
    ["something else", { errors: [{ reason: "domain policy! <x>" }] }, "limit", "(domainpolicyx)"],
    ["no reason given", {}, "limit", "Gmail refused to send."],
  ])("explains when %s", async (_why, body, kind, words) => {
    await expect(refuse(body)).rejects.toMatchObject({ kind, message: expect.stringContaining(words) });
  });
});

describe("Google endpoints", () => {
  const client = { clientId: "id", clientSecret: "secret", redirectUri: "https://app.example/api/gmail/callback" };
  const respond = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

  it("asks for offline access and only the needed scopes", () => {
    const url = new URL(consentUrl(client, "state-1"));
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("scope")!.split(" ")).toHaveLength(3);
    expect(url.searchParams.get("state")).toBe("state-1");
    expect(url.toString()).not.toContain("secret");
  });

  it("reads the refresh token and address from the exchange", async () => {
    const idToken = `x.${Buffer.from(JSON.stringify({ email: "Asha@Example.com" })).toString("base64url")}.y`;
    expect(await exchangeCode(client, "code", respond(200, { refresh_token: "r", scope: "a b", id_token: idToken }))).toEqual({ refreshToken: "r", scopes: ["a", "b"], email: "asha@example.com" });
  });

  it("names the failures that need action", async () => {
    await expect(accessToken(client, "r", respond(400, { error: "invalid_grant" }))).rejects.toMatchObject({ kind: "auth" });
    for (const [status, kind] of [[401, "auth"], [429, "limit"], [403, "limit"], [500, "unknown"], [400, "rejected"]] as const) {
      await expect(sendMessage("t", "raw", null, respond(status, {}))).rejects.toMatchObject({ kind });
    }
    await expect(sendMessage("t", "raw", "th", (async () => Promise.reject(new Error("network"))) as typeof fetch)).rejects.toMatchObject({ kind: "unknown" });
    expect(await sendMessage("t", "raw", "th", respond(200, { id: "m1", threadId: "th" }))).toEqual({ messageId: "m1", threadId: "th" });
  });
});

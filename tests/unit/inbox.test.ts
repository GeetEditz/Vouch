/** Reading replies: parsing Gmail and deciding what happens. No network. */
import { describe, expect, it } from "vitest";

import { getThread } from "@/supabase/functions/_shared/gmail/api";
import { syncThread, type InboxStore, type SentThread } from "@/supabase/functions/_shared/gmail/inbox";
import { addressOf, parseMessage, type ThreadMessage } from "@/supabase/functions/_shared/gmail/read";

const b64 = (text: string) => Buffer.from(text).toString("base64url");
const gmail = (over: Record<string, unknown> = {}, headers: Record<string, string> = {}, parts?: unknown[]) => ({
  id: "m1",
  internalDate: "1796040000000",
  labelIds: ["INBOX"],
  payload: {
    mimeType: "multipart/alternative",
    headers: Object.entries({ From: "Priya Iyer <Priya@Northwind.example>", Subject: "Re: Referral", "Message-ID": "<a@x>", ...headers }).map(([name, value]) => ({ name, value })),
    parts: parts ?? [
      { mimeType: "text/plain", body: { data: b64("Sure — I’ll refer you.") } },
      { mimeType: "text/html", body: { data: b64("<p>Sure</p>") } },
      { mimeType: "application/pdf", filename: "jd.pdf", body: { attachmentId: "x" } },
    ],
  },
  ...over,
});

describe("parsing Gmail messages", () => {
  it("reads address, text, attachments and whose it is", () => {
    expect(parseMessage(gmail(), "me@example.com")).toMatchObject({ from: "priya@northwind.example", text: "Sure — I’ll refer you.", html: "<p>Sure</p>", attachments: 1, messageId: "<a@x>", mine: false, autoSubmitted: undefined });
    expect(parseMessage(gmail({ labelIds: ["SENT"] }), "me@example.com")!.mine).toBe(true);
    expect(parseMessage(gmail({}, { From: "me@example.com" }), "Me@Example.com")!.mine).toBe(true);
    expect(parseMessage(gmail({}, { "Auto-Submitted": "auto-replied" }), "me@x.com")!.autoSubmitted).toBe("auto-replied");
  });

  it("copes with junk", () => {
    expect(parseMessage({}, "me@x.com")).toBeNull();
    expect(parseMessage(gmail({}, { From: "no address" }), "me@x.com")).toBeNull();
    expect(parseMessage(gmail({}, {}, [{ mimeType: "text/plain", body: { data: "!!!" } }]), "me@x.com")!.text).toBe("");
    expect(addressOf('"A, B" <a.b@x.example>')).toBe("a.b@x.example");
  });

  it("asks for one thread, and treats a deleted one as empty", async () => {
    const respond = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
    expect(await getThread("t", "abc", respond(200, { messages: [{ id: "1" }] }))).toEqual([{ id: "1" }]);
    expect(await getThread("t", "abc", respond(404, {}))).toEqual([]);
    await expect(getThread("t", "abc", respond(401, {}))).rejects.toMatchObject({ kind: "auth" });
    await expect(getThread("t", "abc", respond(500, {}))).rejects.toMatchObject({ kind: "unknown" });
  });
});

const thread: SentThread = { userId: "u", runId: "r", threadId: "th", contactId: "k", contactEmail: "priya@northwind.example", contactName: "Priya Iyer", companyId: "c", companyName: "Northwind", companyDomain: "northwind.example" };
const message = (text: string, over: Partial<ThreadMessage> = {}): ThreadMessage => ({ id: "m1", from: thread.contactEmail, subject: "Re: Referral", text, html: "", attachments: 0, messageId: "<a@x>", receivedAt: "2026-12-01T05:00:00Z", mine: false, ...over });

function memory(known: string[] = []) {
  const log: string[] = [];
  const saved = new Set(known);
  const store: InboxStore = {
    known: async (ids) => new Set(ids.filter((id) => saved.has(id))),
    save: async (_t, m, seen) => (saved.add(m.id), log.push(`save ${seen.kind} ${seen.sentiment}`), `in-${m.id}`),
    bounced: async () => void log.push("bounced"),
    pauseCompany: async (_t, days) => void log.push(`pause ${days}`),
    replied: async () => void log.push("replied"),
    answer: async () => void log.push("draft answer"),
    todo: async (_t, _i, reason) => void log.push(`todo ${reason}`),
    notify: async (_u, type, title) => void log.push(`${type}: ${title}`),
  };
  const run = (...messages: ThreadMessage[]) => syncThread(thread, messages, store, new Date("2026-12-01T06:00:00Z"));
  return { run, log };
}

describe("what a reply does", () => {
  it.each<[string, string, string[]]>([
    ["good news", "I've referred you.", ["save reply positive", "replied", "reply_received: Priya Iyer at Northwind sent good news", "draft answer"]],
    ["a no", "No openings right now.", ["save reply negative", "replied", "pause 30", "reply_received: Priya Iyer at Northwind sent a no"]],
    ["stop", "Please stop.", ["save reply stop", "replied", "reply_received: Priya Iyer asked you to stop"]],
    ["a question to answer", "Why do you want to join?", ["save reply neutral", "replied", "needs_you: Priya Iyer at Northwind needs your reply", "draft answer"]],
    ["an application link", "Apply via this link: https://northwind.example/j", ["save reply neutral", "replied", "todo apply", "reply_received: Priya Iyer at Northwind sent a reply", "draft answer"]],
    ["a scam", "Pay a registration fee first.", ["save suspicious neutral", "needs_you: Possible scam from priya@northwind.example"]],
    ["out of office", "I am out of office until 5 December.", ["save out_of_office neutral"]],
  ])("records %s", async (_what, text, expected) => {
    const { run, log } = memory();
    expect(await run(message(text))).toBe(1);
    expect(log).toEqual(expected);
  });

  it("handles a bounce without counting it as a reply", async () => {
    const { run, log } = memory();
    await run(message("Address not found: priya@northwind.example", { from: "mailer-daemon@googlemail.com" }));
    expect(log).toEqual(["save bounce neutral", "bounced", "needs_you: Email to Northwind bounced"]);
  });

  it("ignores our own messages and ones already handled", async () => {
    const { run, log } = memory(["old"]);
    expect(await run(message("Hi", { mine: true }), message("I've referred you.", { id: "old" }))).toBe(0);
    expect(log).toEqual([]);
  });
});

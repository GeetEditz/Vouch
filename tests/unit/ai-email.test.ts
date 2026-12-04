/** AI wording is only ever a rephrasing; anything else falls back to rules. No network. */
import { describe, expect, it } from "vitest";

import { aiConfigFrom, checkRewrite, personaliseEmail, type AiConfig, type EmailFacts } from "@/lib/ai/email";
import { OPT_OUT_LINE } from "@/lib/templates";

const link = "https://jobs.example/role/42";
const facts: EmailFacts = {
  jobLink: link,
  contactTitle: "Engineering Manager",
  body: `Hi Priya,\n\nI'm Asha Rao, with 15 months of internship experience at Acme. I'm applying for Frontend Engineer at Northwind and was hoping you might refer me.\n\nJob link: ${link}\n\nThanks,\nAsha Rao\n\n${OPT_OUT_LINE}`,
};
const good = `Hi Priya,\n\nI'm Asha Rao and I have 15 months of internship experience at Acme. Would you be open to referring me for Frontend Engineer at Northwind?\n\n${link}\n\nThanks,\nAsha Rao`;

describe("checking a rewrite", () => {
  it("accepts a faithful one, without the old opt-out line", () => {
    expect(checkRewrite(good, facts)).toBe(good);
    expect(checkRewrite(`${good}\n\n${OPT_OUT_LINE}`, facts)).toBe(good);
  });

  it.each<[string, string]>([
    ["an invented figure", good.replace("15 months", "3 years")],
    ["an invented employer", good.replace("at Acme", "at Acme and Google")],
    ["a changed greeting", good.replace("Hi Priya,", "Dear Priya,")],
    ["a changed sign-off", good.replace(/Asha Rao$/, "Asha")],
    ["a dropped link", good.replace(link, "")],
    ["an added link", `${good.replace("\n\nThanks", " https://evil.example/x\n\nThanks")}`],
    ["a leftover placeholder", good.replace("at Acme", "at [Company]")],
    ["too many words", good.replace("Would you", `${"really ".repeat(130)}Would you`)],
    ["nothing", ""],
  ])("rejects %s", (_what, body) => {
    expect(checkRewrite(body, facts)).toBeNull();
  });
});

const config: AiConfig = { apiKey: "secret", model: "m/1", fallbacks: ["m/2"], appUrl: "https://app.example" };
const answering = (...replies: (string | number)[]) => {
  const calls: { url: string; init: RequestInit }[] = [];
  const doFetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)]!;
    if (typeof reply === "number") return new Response("{}", { status: reply });
    return new Response(JSON.stringify({ model: "m/1", choices: [{ message: { content: JSON.stringify({ body: reply }) } }] }));
  }) as typeof fetch;
  return { doFetch, calls };
};

describe("asking the model", () => {
  it("returns a checked rewrite, with the key only in a header", async () => {
    const { doFetch, calls } = answering(good);
    expect(await personaliseEmail(config, facts, doFetch)).toMatchObject({ model: "m/1" });
    expect(calls[0]!.url).not.toContain("secret");
    expect(String(calls[0]!.init.body)).toContain('"models":["m/1","m/2"]');
    expect(String(calls[0]!.init.body)).not.toContain("secret");
  });

  it("retries once, then gives up to rules", async () => {
    const retried = answering("nonsense", good);
    expect(await personaliseEmail(config, facts, retried.doFetch)).not.toBeNull();
    expect(retried.calls).toHaveLength(2);
    expect(await personaliseEmail(config, facts, answering(500).doFetch)).toBeNull();
    expect(await personaliseEmail(config, facts, (async () => Promise.reject(new Error("down"))) as typeof fetch)).toBeNull();
  });

  it("is off unless switched on with a key and a model", () => {
    const env = (values: Record<string, string>) => (name: string) => values[name];
    expect(aiConfigFrom(env({}))).toBeNull();
    expect(aiConfigFrom(env({ OPENROUTER_API_KEY: "k", AI_MODEL: "m" }))).toBeNull();
    expect(aiConfigFrom(env({ AI_ENABLED: "true", OPENROUTER_API_KEY: "k" }))).toBeNull();
    expect(aiConfigFrom(env({ AI_ENABLED: "true", OPENROUTER_API_KEY: "k", AI_MODEL: "m", AI_MODEL_FALLBACKS: "a, b" }))).toMatchObject({ fallbacks: ["a", "b"] });
  });
});

describe("drafts saved with the old opt-out line", () => {
  it("lose it, and the blank lines before it, before sending", async () => {
    const { withoutOptOut } = await import("@/lib/templates");
    expect(withoutOptOut(`Hi Priya,\n\nThanks,\nAsha\n\n${OPT_OUT_LINE}`)).toBe("Hi Priya,\n\nThanks,\nAsha");
    expect(withoutOptOut("Hi Priya,\n\nThanks,\nAsha")).toBe("Hi Priya,\n\nThanks,\nAsha");
  });
});

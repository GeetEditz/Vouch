/**
 * Optional AI wording for a referral email. The rules email is the source of truth:
 * the model may only rephrase it, and anything doubtful falls back to it.
 * Plain fetch, so the same code runs on Node and Deno.
 */
import { OPT_OUT_LINE } from "../templates.ts";

export type AiConfig = {
  apiKey: string;
  model: string;
  fallbacks: string[];
  appUrl: string;
};

/** null unless AI is switched on and has what it needs. */
export function aiConfigFrom(env: (name: string) => string | undefined): AiConfig | null {
  const apiKey = env("OPENROUTER_API_KEY");
  const model = env("AI_MODEL");
  if (env("AI_ENABLED") !== "true" || !apiKey || !model) return null;
  return {
    apiKey,
    model,
    fallbacks: (env("AI_MODEL_FALLBACKS") ?? "").split(",").map((m) => m.trim()).filter(Boolean),
    appUrl: env("NEXT_PUBLIC_APP_URL") ?? env("APP_URL") ?? "https://example.com",
  };
}

export type EmailFacts = {
  /** The finished rules email. Everything true comes from here. */
  body: string;
  jobLink: string;
  contactTitle: string;
};

const MAX_WORDS = 120;
const TIMEOUT_MS = 10_000;

const SYSTEM = `You rephrase a short job referral request. Rules:
- Use only facts present in the email. Never add experience, skills, numbers, employers, degrees, shared history or praise.
- Keep the greeting line and the sign-off exactly. Keep the job link exactly.
- At most ${MAX_WORDS} words. Plain, polite, no flattery, no subject line, no markdown.
- Reply with JSON only: {"body": "..."}`;

const withoutOptOut = (text: string) => text.replace(OPT_OUT_LINE, "").trim();
const words = (text: string, link: string) => text.replace(link, "").split(/\s+/).filter(Boolean).length;
const numbers = (text: string) => text.match(/\d+/g) ?? [];
const urls = (text: string) => text.match(/https?:\/\/\S+/g) ?? [];

/** The rewrite, or null if it changed something it must not. */
export function checkRewrite(candidate: string, facts: EmailFacts): string | null {
  const original = withoutOptOut(facts.body);
  const body = withoutOptOut(candidate.replace(/\r\n?/g, "\n")).trim();
  const lines = original.split("\n").filter((line) => line.trim());
  const greeting = lines[0] ?? "";
  const signature = lines.at(-1) ?? "";

  if (!body || words(body, facts.jobLink) > MAX_WORDS) return null;
  if (!body.startsWith(greeting) || !body.endsWith(signature)) return null;
  if (facts.jobLink && !body.includes(facts.jobLink)) return null;
  if (urls(body).some((url) => !original.includes(url.replace(/[.,)]+$/, "")))) return null;
  // A figure that wasn't there is an invented fact.
  const known = new Set(numbers(original));
  if (numbers(body).some((n) => !known.has(n))) return null;
  // A capitalised word mid-sentence that wasn't there is most likely an invented name.
  const named = new Set(original.match(/\b[A-Z][A-Za-z]+/g) ?? []);
  const added = [...body.matchAll(/(?<=[a-z,;] )[A-Z][A-Za-z]+/g)].map((m) => m[0]).filter((w) => !named.has(w) && w !== "I");
  if (added.length) return null;
  if (/[{}]|\[[^\]]*\]|\*\*|^#/m.test(body)) return null;
  return `${body}\n\n${OPT_OUT_LINE}`;
}

async function ask(config: AiConfig, user: string, doFetch: typeof fetch): Promise<{ body: string; model: string }> {
  const response = await doFetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": config.appUrl,
      "X-Title": "Vouch",
    },
    body: JSON.stringify({
      model: config.model,
      ...(config.fallbacks.length ? { models: [config.model, ...config.fallbacks] } : {}),
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
      max_tokens: 600,
      temperature: 0.7,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`AI refused (${response.status})`);
  const data = (await response.json()) as { model?: string; choices?: { message?: { content?: string } }[] };
  const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "") as { body?: unknown };
  if (typeof parsed.body !== "string") throw new Error("AI answer had no body");
  return { body: parsed.body, model: data.model ?? config.model };
}

/** One retry for a bad answer. Never throws: null means use the rules email. */
export async function personaliseEmail(
  config: AiConfig,
  facts: EmailFacts,
  doFetch: typeof fetch = fetch,
): Promise<{ body: string; model: string } | null> {
  const user = `Recipient's role: ${facts.contactTitle || "unknown"}\n\nEmail:\n${withoutOptOut(facts.body)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const answer = await ask(config, user, doFetch);
      const body = checkRewrite(answer.body, facts);
      if (body) return { body, model: answer.model };
    } catch {
      // Falls through to the retry, then to rules.
    }
  }
  return null;
}

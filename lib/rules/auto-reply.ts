/**
 * RulesAutoReplyWriter. Cases: docs/rules/auto-reply-cases.md. The safe answer is
 * "needs you" with the draft filled in. Only what was asked is shared.
 */
import type { Classification } from "./classify.ts";
import { CATEGORY_ORDER, type Category, type TalentField } from "./data/replies.ts";

export type ReplyCategory = Category;

export type ComposeInput = {
  classification: Classification;
  settings: {
    enabled: boolean;
    categories: Record<Category, boolean>;
    snippets: Record<Category, string>;
    shareCtc: boolean;
    sharePhone: boolean;
  };
  values: {
    myName: string;
    contactName: string;
    companyName: string;
    jobTitle: string;
    jobLink: string;
    currentCtc: string;
    expectedCtc: string;
    noticePeriod: string;
    currentLocation: string;
    openToRelocation: boolean;
    phone: string;
    availability: string;
  };
  thread: {
    startedByVouch: boolean;
    /** This message already has a reply or draft. */
    handled: boolean;
    /** The user answered by hand after it arrived. */
    userReplied: boolean;
    answered: Category[];
  };
  resumeAvailable: boolean;
  jobClosed: boolean;
  /** End of the first week after connecting Gmail, when still in it. */
  learningUntil: string | null;
};

export type Composed = {
  status: "send" | "needs_you" | "none";
  body: string;
  attachResume: boolean;
  reasons: string[];
};

const nothing = (reason: string): Composed => ({ status: "none", body: "", attachResume: false, reasons: [reason] });

/** Government IDs, bank details and one-time codes never leave in a reply. */
const FORBIDDEN =
  /(?<![+\d])\d{4}[ -]?\d{4}[ -]?\d{4}(?!\d)|\b[A-Z]{5}\d{4}[A-Z]\b|\b[A-Z]{4}0[A-Z0-9]{6}\b|\botp\b|\baccount (number|no)\b|\bifsc\b|\baadhaa?r\b/i;

const FIELD: Record<Exclude<TalentField, "work_mode">, { token: string; label: string; name: string }> = {
  current_ctc: { token: "current_ctc", label: "Current CTC", name: "your current CTC" },
  expected_ctc: { token: "expected_ctc", label: "Expected CTC", name: "your expected CTC" },
  notice_period: { token: "notice_period", label: "Notice period", name: "your notice period" },
  relocation: { token: "relocation", label: "Open to relocation", name: "relocation" },
  current_location: { token: "current_location", label: "Location", name: "your location" },
  phone: { token: "phone", label: "Phone", name: "your phone number" },
};

const plain = (value: string) => value.replace(/[\r\n{}]+/g, " ").trim();

function valuesByToken(values: ComposeInput["values"]): Record<string, string> {
  return {
    current_ctc: plain(values.currentCtc),
    expected_ctc: plain(values.expectedCtc),
    notice_period: plain(values.noticePeriod),
    current_location: plain(values.currentLocation),
    relocation: values.openToRelocation ? "Yes" : "No",
    phone: plain(values.phone),
    availability: plain(values.availability),
    company_name: plain(values.companyName),
    job_title: plain(values.jobTitle),
    job_link: plain(values.jobLink),
  };
}

const tokensIn = (line: string) => [...line.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1]!);

/** Fills a snippet; a line whose value is missing is left out and reported. */
function fill(snippet: string, values: Record<string, string>, missing: Set<string>): string[] {
  return snippet.split("\n").flatMap((line) => {
    const gaps = tokensIn(line).filter((token) => !values[token]);
    if (gaps.length) {
      gaps.forEach((token) => missing.add(token.replaceAll("_", " ")));
      return [];
    }
    return [line.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, token: string) => values[token]!)];
  });
}

/** The details snippet cut down to exactly the fields asked for. */
function detailsLines(input: ComposeInput, values: Record<string, string>, missing: Set<string>, reasons: string[]): string[] {
  const asked = input.classification.fields;
  if (!asked.length) reasons.push("it isn’t clear which details they want");
  if (asked.includes("work_mode")) reasons.push("they asked about where you’d work");
  const wanted = asked.filter((f): f is keyof typeof FIELD => f !== "work_mode");
  const askedTokens = new Set(wanted.map((f) => FIELD[f].token));
  const personal = new Set(Object.values(FIELD).map((f) => f.token));

  const kept = input.settings.snippets.talent_details.split("\n").filter((line) => {
    const used = tokensIn(line).filter((t) => personal.has(t));
    return used.every((t) => askedTokens.has(t));
  });
  const covered = new Set(kept.flatMap(tokensIn));
  for (const field of wanted) {
    if (!covered.has(FIELD[field].token)) kept.push(`${FIELD[field].label}: {{${FIELD[field].token}}}`);
  }

  if (!input.settings.shareCtc && wanted.some((f) => f === "current_ctc" || f === "expected_ctc")) reasons.push("they asked for your CTC");
  if (!input.settings.sharePhone && wanted.includes("phone")) reasons.push("they asked for your phone number");
  return fill(kept.join("\n"), values, missing).filter((line) => line.trim());
}

export function compose(input: ComposeInput): Composed {
  const { classification: seen, settings, thread } = input;
  if (!thread.startedByVouch) return nothing("not a thread Vouch started");
  if (seen.kind !== "reply") return nothing(seen.kind === "suspicious" ? "possible scam" : "not a person’s reply");
  if (seen.sentiment === "stop" || seen.sentiment === "negative") return nothing(`${seen.sentiment} reply`);
  if (thread.handled) return nothing("already handled");
  if (thread.userReplied) return nothing("you already replied");

  const categories = CATEGORY_ORDER.filter((c) => seen.categories.includes(c) && !thread.answered.includes(c));
  if (!categories.length) {
    return seen.needsYou
      ? { status: "needs_you", body: "", attachResume: false, reasons: ["the message needs your judgement"] }
      : nothing("nothing to answer");
  }

  const reasons: string[] = [];
  if (!settings.enabled) reasons.push("auto-replies are off");
  if (categories.some((c) => !settings.categories[c])) reasons.push("one of the topics is switched off");
  if (seen.confidence < 0.75 || seen.needsYou) reasons.push("the message isn’t fully clear");
  if (seen.differentSender) reasons.push("it came from a different address");
  if (input.jobClosed) reasons.push("the job has closed");

  const values = valuesByToken(input.values);
  const missing = new Set<string>();
  const attachResume = categories.includes("resume") && input.resumeAvailable;
  if (categories.includes("resume") && !input.resumeAvailable) reasons.push("there is no resume to attach");

  const parts = categories.flatMap((category) => {
    if (category === "talent_details") return [detailsLines(input, values, missing, reasons).join("\n")];
    if (category === "resume" && !input.resumeAvailable) return [];
    return [fill(settings.snippets[category], values, missing).join("\n").trim()];
  });
  if (missing.size) reasons.push(`your profile is missing: ${[...missing].join(", ")}`);
  if (input.learningUntil) reasons.push("auto-replies need approval in your first week");

  const first = plain(input.values.contactName).split(/\s+/)[0]!;
  const body = [
    first.replace(/\./g, "").length > 1 ? `Hi ${first},` : "Hi there,",
    ...parts.filter(Boolean),
    `Thanks,\n${plain(input.values.myName)}`,
  ].join("\n\n");

  if (FORBIDDEN.test(body)) {
    return { status: "needs_you", body: "", attachResume: false, reasons: ["the draft contained an ID, bank detail or code, so it was discarded"] };
  }
  if (!parts.some(Boolean)) reasons.push("there is nothing safe to say");
  return { status: reasons.length ? "needs_you" : "send", body, attachResume, reasons };
}

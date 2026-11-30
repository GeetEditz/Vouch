/**
 * RulesReplyClassifier. Cases: docs/rules/reply-classifier-cases.md. Anything
 * uncertain gets low confidence so a person looks at it. Never throws.
 */
import {
  ANY_PAY,
  BOUNCE_SENDER,
  BOUNCE_TEXT,
  CATEGORY_ORDER,
  CATEGORY_PATTERNS,
  DELAY_TEXT,
  HINGLISH_HINTS,
  NEGATION_AFTER,
  NEGATION_BEFORE,
  NEGATIVE_PATTERNS,
  NOREPLY_SENDER,
  OOO_TEXT,
  POSITIVE_PATTERNS,
  SCAM_PATTERNS,
  STOP_PATTERNS,
  TALENT_FIELDS,
  UNCERTAIN_PATTERNS,
  URGENT_TEXT,
  type Category,
  type TalentField,
} from "./data/replies.ts";
import { htmlToText } from "./html.ts";

export type Incoming = {
  from: string;
  subject: string;
  text: string;
  html?: string;
  attachments: number;
  /** The Auto-Submitted header, when present. */
  autoSubmitted?: string;
};

export type Context = {
  /** The address we wrote to. */
  contactEmail: string;
  companyDomain: string | null;
};

export type Sentiment = "positive" | "neutral" | "negative" | "stop";

export type Todo = { reason: "apply" | "assessment" | "look"; link: string | null };

export type Classification = {
  kind: "reply" | "out_of_office" | "bounce" | "ignore" | "suspicious";
  sentiment: Sentiment;
  categories: Category[];
  /** The personal details asked for. */
  fields: TalentField[];
  /** 1 only when everything asked was understood; otherwise below 0.75. */
  confidence: number;
  needsYou: boolean;
  differentSender: boolean;
  todo: Todo | null;
  /** For out of office: hold follow-ups until then. */
  holdUntil: string | null;
  bouncedAddress: string | null;
  scamReasons: string[];
  matched: string[];
};

const MAX_CHARS = 5000;
const LOW = 0.5;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const empty = (over: Partial<Classification>): Classification => ({
  kind: "reply",
  sentiment: "neutral",
  categories: [],
  fields: [],
  confidence: LOW,
  needsYou: false,
  differentSender: false,
  todo: null,
  holdUntil: null,
  bouncedAddress: null,
  scamReasons: [],
  matched: [],
  ...over,
});

/** Drops quoted history and the signature, so only what they wrote is read. */
export function ownWords(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    const bare = line.trim();
    if (/^on .{0,120}wrote:$/i.test(bare) || /^-{2,}\s*(original|forwarded) message/i.test(bare) || /^from:\s.+@/i.test(bare)) break;
    if (bare.startsWith(">")) continue;
    if (bare === "--" || bare === "-- ") break;
    if (/^(thanks|thank you|regards|best|best regards|warm regards|kind regards|cheers|sincerely)[,!.]?$/i.test(bare) && kept.some((l) => l.trim())) break;
    kept.push(line);
  }
  return kept.join("\n").trim();
}

const firstLink = (text: string): string | null => {
  const found = /https?:\/\/[^\s<>"')\]]+/i.exec(text)?.[0];
  return found ? found.replace(/[.,;:!?]+$/, "") : null;
};

const domainOf = (email: string) => email.split("@")[1]?.toLowerCase() ?? "";

function returnDate(text: string, now: Date): string | null {
  const match =
    /\b(?:until|till|back on|return(?:ing)?(?: on)?|from)\s+(?:(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})|([a-z]{3,9})\s+(\d{1,2}))(?:,?\s+(\d{4}))?/i.exec(text);
  if (!match) return null;
  const day = Number(match[1] ?? match[4]);
  const month = MONTHS.indexOf((match[2] ?? match[3])!.slice(0, 3).toLowerCase());
  if (month < 0 || day < 1 || day > 31) return null;
  let year = match[5] ? Number(match[5]) : now.getUTCFullYear();
  // A date already gone by means next year.
  if (!match[5] && Date.UTC(year, month, day) < now.getTime() - 86_400_000) year++;
  return new Date(Date.UTC(year, month, day)).toISOString();
}

/** Is the phrase found here being waved away? ("no need to send your resume") */
function negated(text: string, index: number, length: number): boolean {
  const before = text.slice(0, index).split(/[.?!\n]/).at(-1)!.trim().split(/\s+/).slice(-5).join(" ");
  return NEGATION_BEFORE.test(before) || NEGATION_AFTER.test(text.slice(index + length));
}

function categoriesIn(text: string): { category: Category; phrase: string }[] {
  const found: { category: Category; phrase: string }[] = [];
  for (const category of CATEGORY_ORDER) {
    for (const pattern of CATEGORY_PATTERNS[category]) {
      const match = pattern.exec(text);
      if (match && !negated(text, match.index, match[0].length)) {
        found.push({ category, phrase: match[0] });
        break;
      }
    }
  }
  return found;
}

const ASKS = /^(could|can|would|will|please|kindly|share|send|what|how|when|where|which|who|are|is|do|did|have)\b/;

function questions(text: string): string[] {
  return (text.match(/[^.?!\n]+[?]?/g) ?? [])
    .map((sentence) => sentence.replace(/^[\s\-*•\d.)]+/, "").trim())
    .filter((sentence) => sentence.endsWith("?") || ASKS.test(sentence));
}

const any = (patterns: RegExp[], text: string) => patterns.map((p) => p.exec(text)?.[0]).find((m) => m !== undefined);

function fieldsIn(text: string): TalentField[] {
  const found = (Object.keys(TALENT_FIELDS) as TalentField[]).filter((field) => TALENT_FIELDS[field].test(text));
  if (ANY_PAY.test(text) && !found.includes("current_ctc") && !found.includes("expected_ctc")) {
    found.unshift("current_ctc", "expected_ctc");
  }
  return found;
}

/** Everything they wrote, signature included, without the quoted history. */
function unquoted(source: string): string {
  const text = source.split(String.fromCharCode(13)).join("");
  const quoteAt = text.search(/^on .{0,120}wrote:$/m);
  return (quoteAt < 0 ? text : text.slice(0, quoteAt)).replace(/^>.*$/gm, "");
}

function scamSigns(text: string, from: string, context: Context): string[] {
  const reasons = SCAM_PATTERNS.filter(([, pattern]) => pattern.test(text)).map(([reason]) => reason);
  const domain = domainOf(from);
  const company = context.companyDomain?.toLowerCase();
  const elsewhere = company && domain !== company && !domain.endsWith(`.${company}`) && from !== context.contactEmail;
  if (elsewhere && URGENT_TEXT.test(text)) reasons.push("is urgent and comes from outside the company");
  return reasons;
}

export function classify(message: Incoming, context: Context, now: Date = new Date()): Classification {
  const from = message.from.trim().toLowerCase();
  const subject = message.subject.toLowerCase();
  const raw = (message.text.trim() ? message.text : htmlToText(message.html ?? "")).trim();
  const everything = `${subject}\n${raw.toLowerCase()}`;

  if (BOUNCE_SENDER.test(from) || BOUNCE_TEXT.test(subject)) {
    if (DELAY_TEXT.test(everything)) return empty({ kind: "ignore", matched: ["delivery delay"] });
    const address = (everything.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g) ?? []).find((a) => a !== from && !BOUNCE_SENDER.test(a));
    return empty({ kind: "bounce", confidence: 1, bouncedAddress: address ?? context.contactEmail, matched: ["bounce"] });
  }

  const auto = message.autoSubmitted !== undefined && message.autoSubmitted.toLowerCase() !== "no";
  if (auto || OOO_TEXT.test(everything.slice(0, 600))) {
    return empty({ kind: "out_of_office", confidence: 1, holdUntil: returnDate(raw, now), matched: ["automatic reply"] });
  }
  const differentSender = from !== context.contactEmail.toLowerCase();
  const forwarded = /^(fwd?|fw):/.test(subject) || /-{2,}\s*forwarded message/i.test(raw);
  const written = ownWords(raw);
  const truncated = written.length > MAX_CHARS;
  const text = written.slice(0, MAX_CHARS).toLowerCase();

  // Money, identity documents and one-time codes are checked before anything else.
  const scamReasons = scamSigns(unquoted(raw.toLowerCase()), from, context);
  if (scamReasons.length) {
    return empty({ kind: "suspicious", needsYou: true, differentSender, scamReasons, matched: scamReasons });
  }
  if (NOREPLY_SENDER.test(from)) return empty({ kind: "ignore", matched: ["no-reply sender"] });

  const link = firstLink(written) ?? firstLink(raw);
  const wordsOnly = text.replace(/https?:\/\/\S+/g, "").replace(/\b(hi|hello|hey|here|link|jd|attached|pfa|fyi)\b|[^a-z]+/g, " ").trim();
  if (!wordsOnly && (link || message.attachments > 0)) {
    return empty({ needsYou: true, differentSender, todo: { reason: "look", link }, matched: ["only a link or attachment"] });
  }
  if (!text) return empty({ needsYou: true, differentSender, matched: ["nothing to read"] });

  const stop = any(STOP_PATTERNS, text);
  if (stop) return empty({ sentiment: "stop", confidence: 1, differentSender, matched: [stop.trim()] });

  const negative = any(NEGATIVE_PATTERNS, text);
  const positive = any(POSITIVE_PATTERNS, text);
  const mixed = Boolean(negative && positive);
  const sentiment: Sentiment = mixed ? "neutral" : negative ? "negative" : positive ? "positive" : "neutral";

  const found = categoriesIn(text);
  const categories = found.map((f) => f.category);
  const unanswered = questions(text).filter((q) => !categoriesIn(q).length && !any(POSITIVE_PATTERNS, q));
  const uncertain = Boolean(any(UNCERTAIN_PATTERNS, text)) || HINGLISH_HINTS.test(text);
  const sure = categories.length > 0 && !unanswered.length && !mixed && !uncertain && !negative && !truncated && !forwarded && !differentSender;

  const needsApply = categories.includes("application_next_step");
  const needsTest = categories.includes("assessments");
  const todo: Todo | null = needsTest ? { reason: "assessment", link } : needsApply ? { reason: "apply", link } : message.attachments > 0 && !categories.length ? { reason: "look", link } : null;

  return empty({
    sentiment,
    categories: negative && !mixed ? [] : categories,
    fields: categories.includes("talent_details") && !(negative && !mixed) ? fieldsIn(text) : [],
    confidence: sure ? 1 : LOW,
    // A negative reply is only reported; anything doubtful, or from another address, is for the user.
    needsYou:
      differentSender ||
      (!(negative && !mixed) && !sure && !(sentiment === "positive" && !unanswered.length && !categories.length)),
    differentSender,
    todo,
    matched: [stop, negative, positive, ...found.map((f) => f.phrase)].filter((m): m is string => Boolean(m)),
  });
}

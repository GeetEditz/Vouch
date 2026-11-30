/**
 * RulesEmailWriter. Cases: docs/rules/email-writer-cases.md. Anything that would
 * look broken or untrue to the reader blocks the email. Never throws.
 */
import { DEFAULT_TEMPLATES, OPT_OUT_LINE, TEMPLATE_VARIABLES, type TemplateVariable } from "../templates.ts";

export type EmailInput = {
  template: { subject: string; body: string };
  values: {
    my_name: string;
    my_headline: string;
    experience_line: string;
    job_title: string;
    company_name: string;
    job_link: string;
  };
  contact: { fullName: string; title: string };
  /** The same seed and position always give the same wording. */
  seed: string;
  /** The contact's place among colleagues, so they get different variants. */
  position: number;
  roleLines?: { manager?: string; recruiter?: string };
  /** Set for a follow-up: it stays in the first email's thread. */
  replyTo?: string;
};

export type Email = {
  status: "ready" | "blocked";
  subject: string;
  body: string;
  blockedBy: string[];
  matched: string[];
};

const MAX_SUBJECT = 150;
const MAX_BODY = 2000;

const HONORIFIC = /^(dr|mr|mrs|ms|miss|prof|er|shri|smt)\.?(\s+|$)/i;
const ORGANISATION = /\b(pvt|ltd|limited|inc|llp|technologies|solutions|team|careers|recruitment)\b/i;
const COMPANY_SUFFIX = /[\s,]+(private limited|pvt\.? ?ltd\.?|limited|ltd\.?|inc\.?|llc|llp|corporation|corp\.?|gmbh)\s*$/i;
const VARIABLE = /\{\{\s*([^{}]*?)\s*\}\}/g;
// Marks a held variable while choices are picked; templates can't contain it.
const HOLD = String.fromCharCode(1);

const recase = (word: string) =>
  word === word.toUpperCase() || word === word.toLowerCase()
    ? word.toLowerCase().replace(/(^|[-'’])(\p{L})/gu, (_, mark: string, letter: string) => mark + letter.toUpperCase())
    : word;

/** The greeting name and full name; "there" when we can't be sure. */
export function contactName(raw: string): { first: string; full: string } {
  const unknown = { first: "there", full: "there" };
  let name = raw
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .split(",")[0]!
    // Emoji and decoration go; digits, @ and _ stay so they can be rejected.
    .replace(/[^\p{L}\p{M}\p{N}\s.'’@_-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  while (HONORIFIC.test(name)) name = name.replace(HONORIFIC, "").trim();
  if (!name || /[\p{N}@_]/u.test(name) || ORGANISATION.test(name)) return unknown;

  const words = name.split(" ").filter((word) => /\p{L}/u.test(word));
  const first = words[0];
  // A leading initial means we don't know what to call them.
  if (!first || [...first.replace(/[^\p{L}\p{M}]/gu, "")].length < 2) return unknown;
  return { first: recase(first), full: words.map(recase).join(" ") };
}

const PLACE =
  "(pune|mumbai|bangalore|bengaluru|hyderabad|chennai|delhi( ncr)?|ncr|gurgaon|gurugram|noida|kolkata|ahmedabad|jaipur|indore|nagpur|kochi|chandigarh|coimbatore|india|remote|hybrid|on-?site|wfh|work from home)";
/** A place tacked on the end: "SDE- Pune", "Engineer (Remote)", "Analyst, India". */
const TRAILING_PLACE = new RegExp(String.raw`(\s+[-–—]\s*|\s*[-–—]\s+|\s*\(\s*|\s*,\s*)${PLACE}\s*\)?\s*$`, "i");

function withoutPlace(title: string): string {
  let out = title;
  while (TRAILING_PLACE.test(out) && out.replace(TRAILING_PLACE, "").trim()) out = out.replace(TRAILING_PLACE, "").trim();
  return out;
}

export function cleanJobTitle(title: string): string {
  const parts = title
    .replace(/\b(urgent(ly)?[\s!]+)?(hiring|opening|requirement)(\s+for)?\b[!:\s-]*/gi, " ")
    .replace(/\b(req|job)\s*(id|no\.?|#)?\s*[:#-]?\s*\d{3,}\b/gi, " ")
    .replace(/[!*]+/g, " ")
    .split("|")
    .map((part) => part.replace(/\s+/g, " ").replace(/^[\s,:-]+|[\s,:-]+$/g, ""))
    .filter(Boolean);
  return withoutPlace(parts[0] ?? "");
}

/**
 * Colleagues compare notes, so the stock referral email is worded differently for
 * each of them. A template the user has edited is used exactly as written.
 */
const STOCK_VARIED = [
  "{Hi|Hello} {{employee_first_name}},",
  "{I'm {{my_name}}, {{experience_line}}. I'm applying for {{job_title}} at {{company_name}} and was hoping you might refer me." +
    "|I'm {{my_name}}, {{experience_line}}. I saw the {{job_title}} opening at {{company_name}} and wanted to ask if you'd be open to referring me." +
    "|I'm {{my_name}}, {{experience_line}}. The {{job_title}} role at {{company_name}} interests me. Would you be willing to refer me?" +
    "|I'm {{my_name}}, {{experience_line}}. Could you refer me for the {{job_title}} position at {{company_name}}? I'd really appreciate it.}",
  "{Job link|Here is the role|The opening|Role details}: {{job_link}}",
  "Thanks,\n{{my_name}}",
].join("\n\n");

export const cleanCompany = (name: string) => name.replace(COMPANY_SUFFIX, "").trim();

const hash = (text: string) => [...text].reduce((n, ch) => (n * 31 + ch.codePointAt(0)!) >>> 0, 7);

/** Picks one option of each `{a|b}`, leaving `{{variables}}` alone. null when braces are broken. */
function vary(text: string, seed: string, position: number): string | null {
  const held: string[] = [];
  const guarded = text
    .split(HOLD)
    .join("")
    .replace(/\{\{[^{}]*\}\}/g, (variable) => `${HOLD}${held.push(variable) - 1}${HOLD}`);
  let group = 0;
  const spun = guarded.replace(/\{([^{}]*)\}/g, (match, inner: string) => {
    if (!inner.includes("|")) return match;
    const options = inner.split("|");
    return options[(hash(`${seed}:${group++}`) + position) % options.length]!;
  });
  // A choice still touching a brace was nested or unbalanced.
  if (/\{[^{}\n]*\|/.test(spun) || /\|[^{}\n]*\}/.test(spun)) return null;
  return spun.replace(new RegExp(`${HOLD}(\\d+)${HOLD}`, "g"), (_, i: string) => held[Number(i)]!);
}

/** Control characters and line breaks become spaces, so a value can't add headers or lines. */
const oneLine = (text: string) => text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ").replace(/\s+/g, " ").trim();

function roleLine(title: string, lines: EmailInput["roleLines"]): { line: string; role: string } | null {
  const recruiter = /\b(recruit(er|ing|ment)?|talent|human resources|hr|people partner)\b/i.test(title);
  const manager =
    /\b(manager|lead|head|director)\b/i.test(title) && !/\b(product|program(me)?|project|account|sales) manager\b/i.test(title);
  const role = recruiter ? "recruiter" : manager ? "manager" : null;
  const line = role ? lines?.[role]?.trim() : undefined;
  return role && line ? { line, role } : null;
}

export function writeEmail(input: EmailInput): Email {
  const blocked = new Set<string>();
  const matched: string[] = [];
  const name = contactName(input.contact.fullName);
  if (name.first === "there") matched.push("greeting: name unknown");

  const values: Record<TemplateVariable, string> = {
    employee_name: name.full,
    employee_first_name: name.first,
    my_name: oneLine(input.values.my_name),
    my_headline: oneLine(input.values.my_headline),
    experience_line: oneLine(input.values.experience_line),
    job_title: cleanJobTitle(oneLine(input.values.job_title)),
    company_name: cleanCompany(oneLine(input.values.company_name)),
    job_link: oneLine(input.values.job_link),
  };
  const known = new Set<string>(TEMPLATE_VARIABLES);

  const fill = (template: string, overrides: Partial<typeof values> = {}): string => {
    const spun = vary(template, input.seed, input.position);
    if (spun === null) {
      blocked.add("wording choices have unbalanced or nested braces");
      return template;
    }
    // Checked on the template, before values go in, so values are never read as syntax.
    if (/\{\{|\}\}/.test(spun.replace(VARIABLE, ""))) blocked.add("a variable is not closed");
    return spun.replace(VARIABLE, (match, variable: string) => {
      if (!known.has(variable)) {
        blocked.add(`unknown variable ${variable}`);
        return match;
      }
      const value = { ...values, ...overrides }[variable as TemplateVariable];
      if (!value) blocked.add(`missing ${variable}`);
      return value;
    });
  };

  let subject: string;
  if (input.replyTo !== undefined) {
    const original = oneLine(input.replyTo).replace(/^(re:\s*)+/i, "");
    if (!original) blocked.add("the first email has no subject");
    subject = original ? `Re: ${original}` : "";
  } else {
    subject = oneLine(fill(input.template.subject));
    if (subject.length > MAX_SUBJECT) {
      const room = values.job_title.length - (subject.length - MAX_SUBJECT) - 1;
      const short = values.job_title.slice(0, Math.max(0, room)).replace(/\s+\S*$/, "").trim();
      if (short) subject = oneLine(fill(input.template.subject, { job_title: `${short}…` }));
      subject = subject.slice(0, MAX_SUBJECT);
      matched.push("subject shortened");
    }
  }

  const stock = input.replyTo === undefined && input.template.body.replace(/\r\n?/g, "\n") === DEFAULT_TEMPLATES.referral.body;
  let body = fill(stock ? STOCK_VARIED : input.template.body).replace(/\r\n?/g, "\n").trim();
  const extra = roleLine(input.contact.title, input.roleLines);
  if (extra && input.replyTo === undefined) {
    // Before the sign-off, which is the last block.
    const blocks = body.split("\n\n");
    blocks.splice(Math.max(1, blocks.length - 1), 0, extra.line);
    body = blocks.join("\n\n");
    matched.push(`role line: ${extra.role}`);
  }
  body = body.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();

  if (!subject) blocked.add("the subject is empty");
  if (!body) blocked.add("the message is empty");
  if (body.length > MAX_BODY) blocked.add("the message is too long for a referral request");
  if (body && !body.toLowerCase().includes(OPT_OUT_LINE.toLowerCase())) body = `${body}\n\n${OPT_OUT_LINE}`;

  return { status: blocked.size ? "blocked" : "ready", subject, body, blockedBy: [...blocked], matched };
}

/**
 * Every analytics event goes through here, in the browser, on the server and in
 * workers. It drops properties that name something private and blanks anything
 * that looks like an email address or phone number.
 */

/** Property names that never leave. Compared without case, "_", "-" or "$". */
const FORBIDDEN =
  /(email|mail_?to|fullname|firstname|lastname|contactname|employeename|^name$|subject|^body$|bodytext|resume(text|content|body)|snippet|message(body|text)|ctc|salary|compensation|phone|mobile|token|secret|password|apikey|authorization|cookie|linkedinurl|^address$)/;

/** PostHog's own fields that are identifiers, not content. */
const IDENTIFIERS = new Set(["distinct_id", "$distinct_id", "$user_id", "$device_id", "$anon_distinct_id", "$session_id", "$window_id", "$insert_id", "token", "$lib", "$lib_version", "$time", "timestamp", "uuid"]);

const EMAIL = /[A-Z0-9._%+-]+(@|%40)[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?<![\w.-])\+?\(?\d{2,5}\)?[\s.-]?\d{3,5}[\s.-]?\d{3,5}(?![\w.-])/g;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const URL_KEY = /(url|href|referrer|pathname|link)/i;
// Deep enough for the stack traces in exception reports.
const MAX_DEPTH = 10;
/** Counts and categories whose names only look private. */
const COUNTS = new Set(["verifiedemails", "emaillookup"]);
const MAX_TEXT = 500;

export const REDACTED = "[redacted]";

const squash = (key: string) => key.toLowerCase().replace(/[_$-]/g, "");

export const isForbiddenKey = (key: string) => !COUNTS.has(squash(key)) && FORBIDDEN.test(squash(key));

/** Query strings and fragments can carry tokens, so addresses keep only the path. */
const bare = (url: string) => url.split(/[?#]/)[0]!;

export function redactText(text: string): string {
  const ids: string[] = [];
  // Ids are long runs of digits and dashes; set them aside so they aren't read as phones.
  const held = text.replace(UUID, (id) => `\u0000${ids.push(id) - 1}\u0000`);
  return held
    .replace(EMAIL, REDACTED)
    .replace(PHONE, REDACTED)
    .replace(/\u0000(\d+)\u0000/g, (_, i: string) => ids[Number(i)]!)
    .slice(0, MAX_TEXT);
}

function clean(value: unknown, key: string, depth: number): unknown {
  if (typeof value === "string") {
    const text = URL_KEY.test(key) || /^https?:\/\//i.test(value) ? bare(value) : value;
    return redactText(text);
  }
  if (value === null || typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) return REDACTED;
  if (Array.isArray(value)) return value.map((item) => clean(item, key, depth + 1));
  if (value instanceof Date) return value.toISOString();
  return sanitize(value as Record<string, unknown>, depth + 1);
}

export function sanitize(properties: Record<string, unknown>, depth = 0): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (IDENTIFIERS.has(key)) out[key] = value;
    else if (!isForbiddenKey(key)) out[key] = clean(value, key, depth);
  }
  return out;
}

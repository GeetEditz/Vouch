/** Turns a Gmail thread into the few things Vouch needs from each message. */
import { list, obj, str } from "../sources/read.ts";

export type ThreadMessage = {
  id: string;
  from: string;
  subject: string;
  text: string;
  html: string;
  attachments: number;
  autoSubmitted?: string;
  /** The Message-ID header, for threading an answer. */
  messageId: string;
  receivedAt: string;
  /** Sent by this mailbox itself. */
  mine: boolean;
};

const MAX_PART = 200_000;

function decode(data: string): string {
  try {
    const binary = atob(data.replace(/-/g, "+").replace(/_/g, "/"));
    return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  } catch {
    return "";
  }
}

/** "Priya Iyer <priya@x.com>" or a bare address, lowercased; "" when there is none. */
export function addressOf(header: string): string {
  const inBrackets = /<([^<>\s]+@[^<>\s]+)>\s*$/.exec(header.trim())?.[1];
  const found = inBrackets ?? /[^\s<>"',;]+@[^\s<>"',;]+/.exec(header)?.[0] ?? "";
  return found.toLowerCase();
}

type Found = { text: string; html: string; attachments: number };

function walk(part: unknown, found: Found, depth: number): void {
  if (depth > 8) return;
  const node = obj(part);
  const type = str(node.mimeType).toLowerCase();
  const body = obj(node.body);
  if (str(node.filename)) {
    found.attachments++;
  } else if (type === "text/plain" || type === "text/html") {
    const key = type === "text/plain" ? "text" : "html";
    if (found[key].length < MAX_PART) found[key] += decode(str(body.data)).slice(0, MAX_PART);
  }
  for (const child of list(node.parts)) walk(child, found, depth + 1);
}

export function parseMessage(raw: unknown, mailbox: string): ThreadMessage | null {
  const message = obj(raw);
  const id = str(message.id);
  const payload = obj(message.payload);
  const headers = new Map(list(payload.headers).map((h) => [str(obj(h).name).toLowerCase(), str(obj(h).value)]));
  const from = addressOf(headers.get("from") ?? "");
  if (!id || !from) return null;

  const found: Found = { text: "", html: "", attachments: 0 };
  walk(payload, found, 0);
  const at = Number(str(message.internalDate) || NaN);
  const labels = list(message.labelIds).map(str);
  return {
    id,
    from,
    subject: headers.get("subject") ?? "",
    text: found.text,
    html: found.html,
    attachments: found.attachments,
    autoSubmitted: headers.get("auto-submitted") || undefined,
    messageId: headers.get("message-id") ?? "",
    receivedAt: new Date(Number.isFinite(at) ? at : 0).toISOString(),
    mine: from === mailbox.toLowerCase() || labels.includes("SENT") || labels.includes("DRAFT"),
  };
}

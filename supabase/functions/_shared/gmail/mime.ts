/** Builds the message Gmail sends: plain text, optionally with the resume attached. */

export type Attachment = { filename: string; contentType: string; bytes: Uint8Array };

export type Message = {
  from: { name: string; email: string };
  to: string;
  subject: string;
  body: string;
  /** Message-ID of the email being followed up. */
  inReplyTo?: string;
  attachment?: Attachment;
};

const encoder = new TextEncoder();

const base64 = (bytes: Uint8Array) => {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};
const wrap = (text: string) => text.replace(/.{1,76}/g, "$&\r\n").trimEnd();

/** Nothing in a header may start a new line. */
const header = (value: string) => value.replace(/[\r\n\u0000]+/g, " ").trim();

/** RFC 2047 for anything outside plain ASCII. */
function encodedWord(value: string): string {
  const clean = header(value);
  if (/^[\x20-\x7e]*$/.test(clean)) return clean;
  const words: string[] = [];
  let chunk = "";
  for (const ch of clean) {
    if (encoder.encode(chunk + ch).length > 45) {
      words.push(chunk);
      chunk = "";
    }
    chunk += ch;
  }
  words.push(chunk);
  return words.map((word) => `=?UTF-8?B?${base64(encoder.encode(word))}?=`).join(" ");
}

function address(email: string): string {
  const clean = email.trim();
  if (!/^[^\s<>@,;"]+@[^\s<>@,;"]+\.[^\s<>@,;"]+$/.test(clean)) throw new Error("That is not a single email address");
  return clean;
}

export function buildMime(message: Message, boundary = `vouch-${crypto.randomUUID()}`): string {
  const name = header(message.from.name).replace(/["\\<>]/g, "");
  const from = /^[\x20-\x7e]*$/.test(name) ? `"${name}"` : encodedWord(name);
  const headers = [
    `From: ${name ? `${from} ` : ""}<${address(message.from.email)}>`,
    `To: <${address(message.to)}>`,
    `Subject: ${encodedWord(message.subject)}`,
    "MIME-Version: 1.0",
  ];
  if (message.inReplyTo) headers.push(`In-Reply-To: ${header(message.inReplyTo)}`, `References: ${header(message.inReplyTo)}`);

  const text = [
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap(base64(encoder.encode(message.body.replace(/\r?\n/g, "\r\n")))),
  ];
  if (!message.attachment) return [...headers, ...text].join("\r\n");

  const filename = header(message.attachment.filename).replace(/[^\w .()-]/g, "_") || "resume.pdf";
  return [
    ...headers,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    ...text,
    `--${boundary}`,
    `Content-Type: ${header(message.attachment.contentType)}; name="${filename}"`,
    `Content-Disposition: attachment; filename="${filename}"`,
    "Content-Transfer-Encoding: base64",
    "",
    wrap(base64(message.attachment.bytes)),
    `--${boundary}--`,
  ].join("\r\n");
}

/** Gmail's `raw` field. */
export const toRaw = (mime: string) => base64(encoder.encode(mime)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

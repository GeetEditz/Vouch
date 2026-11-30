/**
 * Reads a resume PDF into text and link targets (cases F1–F12), then hands it to
 * the rules parser. Used by the upload action; never throws.
 */
import { getDocumentProxy } from "unpdf";

import { layoutPage, type TextItem } from "../rules/pdf-layout.ts";
import { MAX_CHARS, parseResumeText, type ResumeResult } from "../rules/resume.ts";

export const MAX_PDF_BYTES = 5 * 1024 * 1024;
const MAX_PAGES = 10;
const TIMEOUT_MS = 10_000;

export type PdfRead =
  | { status: "rejected" | "unreadable"; message: string }
  | { status: "read"; text: string; links: string[] };

const fail = (status: "rejected" | "unreadable", message: string): PdfRead => ({ status, message });

async function extract(bytes: Uint8Array): Promise<PdfRead> {
  // pdf.js takes ownership of the buffer, so give it a copy.
  const pdf = await getDocumentProxy(bytes.slice());
  const pages: string[] = [];
  const links: string[] = [];
  let length = 0;

  for (let number = 1; number <= Math.min(pdf.numPages, MAX_PAGES) && length < MAX_CHARS; number++) {
    const page = await pdf.getPage(number);
    const [content, annotations] = await Promise.all([page.getTextContent(), page.getAnnotations()]);
    const items: TextItem[] = content.items.flatMap((item) =>
      "str" in item ? [{ text: item.str, x: item.transform[4] as number, y: item.transform[5] as number, width: item.width }] : [],
    );
    const text = layoutPage(items, page.getViewport({ scale: 1 }).width);
    pages.push(text);
    length += text.length;
    for (const annotation of annotations) if (typeof annotation.url === "string") links.push(annotation.url);
  }
  return { status: "read", text: pages.join("\n"), links };
}

export async function readPdf(bytes: Uint8Array): Promise<PdfRead> {
  if (!bytes.length) return fail("rejected", "That file is empty.");
  if (bytes.length > MAX_PDF_BYTES) return fail("rejected", "The PDF must be 5 MB or smaller.");
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") return fail("rejected", "That file isn’t a PDF.");

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<PdfRead>((resolve) => {
      timer = setTimeout(() => resolve(fail("unreadable", "Reading this PDF took too long.")), TIMEOUT_MS);
    });
    return await Promise.race([extract(bytes), timeout]);
  } catch (error) {
    const locked = error instanceof Error && error.name === "PasswordException";
    return fail("unreadable", locked ? "Remove the password and upload it again." : "We couldn’t open that PDF.");
  } finally {
    clearTimeout(timer);
  }
}

export async function parseResumePdf(
  bytes: Uint8Array,
  now: Date = new Date(),
): Promise<{ read: PdfRead; result: ResumeResult | null }> {
  const read = await readPdf(bytes);
  return { read, result: read.status === "read" ? parseResumeText(read.text, now, read.links) : null };
}

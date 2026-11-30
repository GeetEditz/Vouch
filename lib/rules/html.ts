/** Small, forgiving HTML reading for job pages. No DOM, so it runs on Node and Deno. */

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", bull: "•", rupee: "₹",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === "#") {
      const code = name[1]?.toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

/** Plain text with line breaks kept. Scripts, styles and all markup are removed. */
export function htmlToText(html: string): string {
  // Some feeds send HTML that is itself entity-encoded.
  const source = /&lt;\/?[a-z]/i.test(html) && !/<[a-z]/i.test(html) ? decodeEntities(html) : html;
  return decodeEntities(
    source
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?(<\/\1\s*>|$)/gi, " ")
      .replace(/<li\b[^>]*>/gi, "\n• ")
      .replace(/<(br|\/p|\/div|\/h[1-6]|\/li|\/tr|\/ul|\/ol)\b[^>]*>/gi, "\n")
      .replace(/<[^>]*>/g, " "),
  )
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function attributes(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    out[m[1]!.toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return out;
}

export function metaContent(html: string, name: string): string {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attributes(m[0]);
    if ((a.property ?? a.name)?.toLowerCase() === name && a.content) return a.content.trim();
  }
  return "";
}

export function firstTagText(html: string, tag: "h1" | "title"): string {
  const match = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i").exec(html);
  return match ? htmlToText(match[1]!).replace(/\s+/g, " ").trim() : "";
}

export function inputValue(html: string, id: string): string | null {
  for (const m of html.matchAll(/<input\b[^>]*>/gi)) {
    const a = attributes(m[0]);
    if (a.id === id) return a.value ?? null;
  }
  return null;
}

export function links(html: string): string[] {
  return [...html.matchAll(/<a\b[^>]*>/gi)].map((m) => attributes(m[0]).href).filter((h) => h !== undefined);
}

/** Every JSON-LD block that parses; a broken block never hides the others. */
export function jsonLdBlocks(html: string): unknown[] {
  const out: unknown[] = [];
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = m[1]!.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "").trim();
    for (const attempt of [raw, raw.replace(/[\u0000-\u001f]+/g, " ")]) {
      try {
        out.push(JSON.parse(attempt));
        break;
      } catch {
        // Try the repaired form, then give up on this block only.
      }
    }
  }
  return out;
}

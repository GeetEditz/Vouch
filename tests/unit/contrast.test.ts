import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8");

function tokens(selector: ":root" | ".dark") {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map(([, name, hex]) => [name!, hex!]),
  );
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high! + 0.05) / (low! + 0.05);
}

describe.each([":root", ".dark"] as const)("colour contrast in %s", (selector) => {
  const t = tokens(selector);

  it("form control boundaries reach 3:1 against every surface", () => {
    for (const surface of ["background", "card", "popover"]) {
      expect(contrast(t.field!, t[surface]!), `field on ${surface}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("text reaches 4.5:1", () => {
    for (const [text, surface] of [
      ["foreground", "background"],
      ["muted-foreground", "background"],
      ["muted-foreground", "card"],
      ["destructive-text", "card"],
      ["destructive-foreground", "destructive"],
      ["primary-foreground", "primary"],
    ] as const) {
      expect(contrast(t[text]!, t[surface]!), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

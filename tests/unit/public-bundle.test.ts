import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * `next/link` and lucide's icons are client modules shared with the signed-in app.
 * Importing either from a public page makes Next download the app's chunks there,
 * which dropped the landing page's Lighthouse score from 97 to 81.
 */
const root = path.resolve(__dirname, "../..");
const BANNED = /^(next\/link|lucide-react)$/;

function importsOf(file: string, seen = new Set<string>()): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  const source = readFileSync(file, "utf8");
  return [...source.matchAll(/^(?:import|export)\s[^;]*?from\s+"([^"]+)"/gm)].flatMap(([, spec]) => {
    if (!spec!.startsWith("@/")) return [spec!];
    const base = path.join(root, spec!.slice(2));
    const next = [`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate));
    return next ? importsOf(next, seen) : [];
  });
}

describe.each(["app/(marketing)/page.tsx", "app/(marketing)/bot/page.tsx", "app/(marketing)/privacy/page.tsx", "app/(marketing)/terms/page.tsx", "app/not-found.tsx", "app/layout.tsx"])("%s", (file) => {
  it("keeps app client modules out of public pages", () => {
    expect(importsOf(path.join(root, file)).filter((spec) => BANNED.test(spec))).toEqual([]);
  });
});

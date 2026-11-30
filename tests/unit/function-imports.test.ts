/** Edge Functions run on Deno, which needs every relative import to name its file. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = path.resolve("supabase/functions");
const IMPORT = /^\s*(?:import|export)\s(?!type\b)[^;]*?\sfrom\s+["'](\.{1,2}\/[^"']+)["']|^\s*import\s+["'](\.{1,2}\/[^"']+)["']/gm;

describe("Edge Function imports", () => {
  it("resolve exactly as written, all the way down", () => {
    const queue = readdirSync(ROOT)
      .map((name) => path.join(ROOT, name, "index.ts"))
      .filter((file) => existsSync(file));
    expect(queue.length).toBeGreaterThan(3);

    const seen = new Set<string>();
    const broken: string[] = [];
    while (queue.length) {
      const file = queue.pop()!;
      if (seen.has(file)) continue;
      seen.add(file);
      for (const match of readFileSync(file, "utf8").matchAll(IMPORT)) {
        const spec = (match[1] ?? match[2])!;
        const target = path.resolve(path.dirname(file), spec);
        if (/\.(ts|json)$/.test(spec) && existsSync(target)) queue.push(target);
        else broken.push(`${path.relative(process.cwd(), file)} imports "${spec}"`);
      }
    }
    expect(broken).toEqual([]);
  });
});

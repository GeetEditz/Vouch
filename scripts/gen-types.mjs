// Regenerates lib/supabase/database.types.ts from the local database.
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const types = execSync("pnpm exec supabase gen types typescript --local --schema public", {
  encoding: "utf8",
  maxBuffer: 20 * 1024 * 1024,
});
if (!types.includes("export type Database")) {
  throw new Error("Type generation returned no Database type; is the local stack running?");
}
writeFileSync("lib/supabase/database.types.ts", types);
console.log("Wrote lib/supabase/database.types.ts");

// Writes .env.local from .env.example and the running local Supabase stack.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (existsSync(".env.local")) {
  console.log(".env.local already exists; leaving it alone.");
  process.exit(0);
}

const output = execSync("pnpm exec supabase status -o env", { encoding: "utf8" });
const status = Object.fromEntries(
  [...output.matchAll(/^([A-Z0-9_]+)="?(.*?)"?\r?$/gm)].map((m) => [m[1], m[2]]),
);

const values = {
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: status.SECRET_KEY,
};

let env = readFileSync(".env.example", "utf8");
for (const [key, value] of Object.entries(values)) {
  if (!value) throw new Error(`supabase status did not report a value for ${key}`);
  env = env.replace(new RegExp(`^${key}=.*$`, "m"), `${key}=${value}`);
}
writeFileSync(".env.local", env);
console.log("Wrote .env.local");

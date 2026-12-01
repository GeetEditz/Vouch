/**
 * The three events that matter most reach the analytics host, with no email
 * address in anything sent. The host is a stand-in on this machine.
 */
import { createServer, type Server } from "node:http";
import { gunzipSync } from "node:zlib";

import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { signIn } from "../sign-in";

const sent: string[] = [];
let host: Server;

/** The libraries send plain JSON, gzip, or a base64 form field. */
function readable(body: Buffer): string {
  const text = (body[0] === 0x1f && body[1] === 0x8b ? gunzipSync(body) : body).toString("utf8");
  return text.startsWith("data=") ? Buffer.from(decodeURIComponent(text.slice(5)), "base64").toString("utf8") : text;
}

const seen = (event: string) => sent.some((payload) => payload.includes(`"event":"${event}"`));

test.beforeAll(async () => {
  host = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      if (chunks.length) sent.push(readable(Buffer.concat(chunks)));
      response.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
      response.end("{}");
    });
  });
  await new Promise<void>((resolve) => host.listen(54999, "127.0.0.1", resolve));
});

test.afterAll(() => void host.close());

// The browser library drops traffic from automated browsers.
test.use({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Object.getPrototypeOf(navigator), "webdriver", { get: () => false });
    // Client hints still say "HeadlessChrome".
    Object.defineProperty(Object.getPrototypeOf(navigator), "userAgentData", { get: () => undefined });
  });
});

test("a visit and a new account are recorded", async ({ page }) => {
  await page.goto("/");
  await expect.poll(() => seen("$pageview"), { timeout: 20_000 }).toBe(true);
  // A new account starts at onboarding.
  await signIn(page, `analytics-${Date.now()}@vouch.local`, /\/onboarding$/);
  await expect.poll(() => seen("signed_up"), { timeout: 20_000 }).toBe(true);
});

test("starting a run is recorded", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  expect(url, "only against a local stack").toMatch(/127\.0\.0\.1|localhost/);
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const userId = (await admin.from("profiles").select("id").eq("full_name", "Ishaan Verma").single()).data!.id;
  expect((await admin.from("usage_daily").delete().eq("user_id", userId)).error).toBeNull();

  await signIn(page, "demo-paid@vouch.local");
  await page.goto("/jobs?sort=match");
  await page.locator("main li").getByRole("button", { name: "Run agent", exact: true }).and(page.locator(":enabled")).first().click();
  await expect.poll(() => seen("run_started"), { timeout: 20_000 }).toBe(true);
});

test("no email address is sent", () => {
  expect(sent.length).toBeGreaterThan(0);
  expect(sent.join("\n")).not.toMatch(/[\w.+-]+(@|%40)[\w-]+\.[a-z]{2,}/i);
});

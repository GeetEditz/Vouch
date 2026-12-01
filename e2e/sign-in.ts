/** Email-link sign-in through the local inbox. */
import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";

const MAILPIT = "http://127.0.0.1:54324";

/** Repeated local runs would otherwise hit the sign-in rate limit. */
export async function clearRateLimits() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  expect(url, "browser tests only run against a local stack").toMatch(/127\.0\.0\.1|localhost/);
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const { error } = await admin.from("rate_limits").delete().neq("key", "");
  expect(error).toBeNull();
}

async function linkFor(email: string, after: number): Promise<string> {
  let link = "";
  await expect
    .poll(
      async () => {
        const search = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}&limit=1`);
        const latest = (await search.json()).messages?.[0];
        if (!latest || Date.parse(latest.Created) < after) return "";
        const message = await (await fetch(`${MAILPIT}/api/v1/message/${latest.ID}`)).json();
        link = /href="([^"]+)"/.exec(message.HTML)?.[1]?.replace(/&amp;/g, "&") ?? "";
        return link;
      },
      { message: "sign-in email", timeout: 20_000 },
    )
    .not.toBe("");
  return link;
}

export async function signIn(page: Page, email: string, landing: RegExp = /\/dashboard$/) {
  await clearRateLimits();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  const sentAfter = Date.now() - 2000;
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText("Check your inbox")).toBeVisible();
  await page.goto(await linkFor(email, sentAfter));
  await expect(page).toHaveURL(landing);
}

import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

const EMAIL = "demo@vouch.local";
const MAILPIT = "http://127.0.0.1:54324";

/** The sign-in link from the newest message to the demo user, via the local inbox. */
async function signInLink(after: number): Promise<string> {
  let link = "";
  await expect
    .poll(
      async () => {
        const search = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${EMAIL}`)}&limit=1`);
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

test.beforeAll(async () => {
  // Repeated local runs would otherwise hit the sign-in rate limit.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  expect(url, "the smoke test only runs against a local stack").toMatch(/127\.0\.0\.1|localhost/);
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const { error } = await admin.from("rate_limits").delete().neq("key", "");
  expect(error).toBeNull();
});

test("sign in, save a setting, and see activity", async ({ page }) => {
  await test.step("sign in with an email link", async () => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(EMAIL);
    const sentAfter = Date.now() - 2000;
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(page.getByText("Check your inbox")).toBeVisible();
    await page.goto(await signInLink(sentAfter));
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Agent log" })).toBeVisible();
  });

  await test.step("save a setting and read it back", async () => {
    await page.goto("/configure?tab=outreach");
    const cap = page.getByLabel("Daily email cap");
    const original = await cap.inputValue();
    const changed = original === "21" ? "22" : "21";
    const save = page.getByRole("tabpanel").getByRole("button", { name: "Save" });

    await cap.fill(changed);
    await save.click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    await page.reload();
    await expect(cap).toHaveValue(changed);

    await cap.fill(original);
    await save.click();
    await expect(page.getByText("Saved", { exact: true }).first()).toBeVisible();
  });

  await test.step("activity lists runs", async () => {
    await page.goto("/activity");
    await expect(page.getByRole("heading", { name: "Job Referral Activity" })).toBeVisible();
    await expect(page.locator("tbody tr").first()).toBeVisible();
  });
});

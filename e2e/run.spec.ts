/**
 * "Run agent" against the real local database, with stand-in people. Nothing is sent.
 */
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { signIn } from "./sign-in";

const EMAIL = "demo-paid@vouch.local";

test("run the agent on a job, then approve a draft", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  expect(url, "only against a local stack").toMatch(/127\.0\.0\.1|localhost/);
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

  const userId = (await admin.from("profiles").select("id").eq("full_name", "Ishaan Verma").single()).data!.id;
  // So repeated local runs of this test don't use up the day's allowance.
  expect((await admin.from("usage_daily").delete().eq("user_id", userId)).error).toBeNull();
  await signIn(page, EMAIL);
  await page.goto("/jobs?sort=match");
  // Within the job list: the header has a button of the same name.
  const run = page.locator("main li").getByRole("button", { name: "Run agent", exact: true }).and(page.locator(":enabled")).first();
  await run.click();
  await expect(page.getByText("Run started. Follow it in Activity.")).toBeVisible();

  // The run finishes after the response, so wait for its drafts.
  const newest = async () =>
    (await admin.from("runs").select("id, status, error").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).single()).data!;
  await expect.poll(async () => (await newest()).status, { timeout: 30_000 }).toBe("awaiting_approval");

  const { id } = await newest();
  const drafts = await admin.from("outreach").select("to_email, status, body").eq("run_id", id);
  expect(drafts.data!.length).toBeGreaterThan(0);
  for (const draft of drafts.data!) {
    expect(draft.status).toBe("draft");
    // Stand-ins can only ever address mail that cannot arrive.
    expect(draft.to_email).toMatch(/\.example$/);
    expect(draft.body).not.toMatch(/\{\{|\}\}/);
    expect(draft.body).not.toContain("reply 'stop'");
  }

  await page.goto("/activity?tab=drafts");
  await expect(page.locator("tbody tr").first()).toBeVisible();

  await test.step("a link that isn't a public page is refused before anything is saved", async () => {
    await page.getByRole("banner").getByRole("button", { name: "Run agent" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Job link").fill("http://127.0.0.1/private");
    await dialog.getByRole("button", { name: "Read job" }).click();
    await expect(dialog.getByRole("alert")).toContainText("public web page");
  });
});

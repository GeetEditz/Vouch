/**
 * "I know someone": a draft for a person the user names, under the same rules as
 * a run. Local database and stand-in address checks. Nothing is sent.
 */
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { signIn } from "./sign-in";

test("draft a referral to someone you know", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  expect(url, "only against a local stack").toMatch(/127\.0\.0\.1|localhost/);
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const userId = (await admin.from("profiles").select("id").eq("full_name", "Ishaan Verma").single()).data!.id;
  expect((await admin.from("usage_daily").delete().eq("user_id", userId)).error).toBeNull();

  await signIn(page, "demo-paid@vouch.local");
  await page.goto("/jobs?sort=match");
  const stamp = Date.now();
  const friend = `meera.${stamp}@friends.example`;
  const ask = async (email: string) => {
    await page.locator("main li").getByRole("button", { name: "I know someone" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Their name").fill("Meera Nair");
    await dialog.getByLabel("Their work email").fill(email);
    await dialog.getByRole("button", { name: "Write the draft" }).click();
    return dialog;
  };

  // The stand-in checker treats this one as unverifiable.
  const refused = await ask(`risky.${stamp}@friends.example`);
  await expect(refused.getByRole("alert")).toContainText("couldn’t verify");
  await page.keyboard.press("Escape");

  await ask(friend);
  await expect(page.getByText("Draft ready in Activity.", { exact: false })).toBeVisible();
  const drafts = (await admin.from("outreach").select("status, body, run_id, runs(status)").eq("to_email", friend)).data!;
  expect(drafts).toHaveLength(1);
  expect(drafts[0]!.status).toBe("draft");
  expect(drafts[0]!.body).toContain("Meera");

  const again = await ask(friend);
  await expect(again.getByRole("alert")).toContainText("already asked");
});

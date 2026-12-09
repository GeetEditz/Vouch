/** The guided tour: opens once for a new person, says what to do and not, and can be skipped or replayed. */
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { signIn } from "./sign-in";

const DEMO = "11111111-1111-4111-8111-111111111111";
const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const ALL = ["app", "onboarding-1", "onboarding-2", "onboarding-3", "onboarding-4", "onboarding-5", "onboarding-6"];

// The demo person is made a first-time user for these tests, and put back afterwards.
test.beforeEach(async () => {
  expect((await admin().from("profiles").update({ tours_seen: [] }).eq("id", DEMO)).error).toBeNull();
});
test.afterEach(async () => {
  await admin().from("profiles").update({ tours_seen: ALL, onboarded: true }).eq("id", DEMO);
});

test("the app tour opens once, walks through the app, and stays closed once skipped", async ({ page }) => {
  await signIn(page, "demo@vouch.local");
  const tour = page.getByRole("dialog", { name: "Welcome to Vouch" });
  await expect(tour).toBeVisible();
  await expect(tour).toContainText("Nothing is sent until you approve it");

  await tour.getByRole("button", { name: "Next" }).click();
  const jobs = page.getByRole("dialog", { name: "1. Pick a job" });
  await expect(jobs).toBeVisible();
  await expect(jobs).toContainText("Don’t run a company you’ve already contacted");
  await page.waitForTimeout(600);
  await page.screenshot({ path: process.env.TOUR_SHOTS ? `${process.env.TOUR_SHOTS}/app-step-2.png` : undefined });

  await jobs.getByRole("button", { name: "Skip tour" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Remembered on the account: a reload, or another browser, doesn't open it again, but the Help link does.
  await expect.poll(async () => (await admin().from("profiles").select("tours_seen").eq("id", DEMO).single()).data?.tours_seen).toContain("app");
  await page.reload();
  await page.waitForTimeout(1200);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/help");
  await page.getByRole("link", { name: "Take the tour" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Vouch" })).toBeVisible();
});

test("each setup step has its own tour, with a button to show it again", async ({ page }) => {
  // A person who hasn't finished setup.
  expect((await admin().from("profiles").update({ onboarded: false }).eq("id", DEMO)).error).toBeNull();
  await runOnboardingTour(page);
});

async function runOnboardingTour(page: import("@playwright/test").Page) {
  await signIn(page, "demo@vouch.local", /\/onboarding$/);
  const first = page.getByRole("dialog", { name: "Upload your resume" });
  await expect(first).toBeVisible();
  await expect(first).toContainText("Don’t upload a photo");
  await page.screenshot({ path: process.env.TOUR_SHOTS ? `${process.env.TOUR_SHOTS}/onboarding-step-1.png` : undefined });
  await first.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Check what we filled in" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Show me how" }).click();
  await expect(page.getByRole("dialog", { name: "Upload your resume" })).toBeVisible();
}

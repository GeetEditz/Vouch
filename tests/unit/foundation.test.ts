import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { greeting } from "@/lib/dates";
import { defaultOutreachMode, isWarmingUp, resolveOutreachMode } from "@/lib/outreach-mode";
import { PLAN_IDS, PLANS, resolvePlan } from "@/lib/plans";
import { decideRoute, safeNext } from "@/lib/routing";
import { AUTO_REPLY_CATEGORIES, parseSection, settingsSchemas } from "@/lib/settings";
import { DEFAULT_TEMPLATES } from "@/lib/templates";

const migrations = path.resolve(__dirname, "../../supabase/migrations");
const sql = readdirSync(migrations)
  .sort()
  .map((file) => readFileSync(path.join(migrations, file), "utf8"))
  .join("\n")
  .replace(/\r\n/g, "\n");

describe("plan limits", () => {
  it("match the plan_limits rows the database enforces", () => {
    // The latest migration that writes the table is what the database ends up with.
    const latest = sql.slice(sql.lastIndexOf("insert into public.plan_limits")).split(";")[0]!;
    for (const id of PLAN_IDS) {
      const p = PLANS[id];
      expect(latest).toContain(
        `('${id}', ${p.runsPerDay}, ${p.maxFollowups}, ${p.autopilot}, ${p.dailyEmailCap}, ${p.aiActionsPerDay})`,
      );
    }
    expect(PLAN_IDS.map((id) => PLANS[id].runsPerDay)).toEqual([2, 8, 8, 8]);
  });

  it("never exceed the hard email cap", () => {
    for (const id of PLAN_IDS) expect(PLANS[id].dailyEmailCap).toBeLessThanOrEqual(40);
  });

  it("allow nothing once expired", () => {
    const now = new Date("2026-11-30T00:00:00Z");
    expect(resolvePlan("allin", "2026-11-29T00:00:00Z", now).limits.runsPerDay).toBe(0);
    expect(resolvePlan("allin", "2026-12-01T00:00:00Z", now).limits.runsPerDay).toBe(8);
    expect(resolvePlan("trial", null, now).expired).toBe(false);
  });
});

describe("default templates", () => {
  it("match what the signup trigger inserts", () => {
    const asSqlLiteral = (text: string) => text.replace(/'/g, "''").replace(/\n/g, "\\n");
    for (const template of Object.values(DEFAULT_TEMPLATES)) {
      expect(sql).toContain(`'${asSqlLiteral(template.subject)}'`);
      expect(sql).toContain(`E'${asSqlLiteral(template.body)}'`);
    }
  });
});

describe("settings", () => {
  it("fills every default from an empty row", () => {
    expect(parseSection("autopilot", {})).toMatchObject({ mode: "autopilot", minScore: 70 });
    // Unset until the user chooses; see defaultOutreachMode.
    expect(parseSection("outreach", {}).mode).toBeUndefined();
    expect(parseSection("outreach", {})).toMatchObject({
      contactsPerCompany: 4,
      dailyEmailCap: 25,
      windowStart: "09:00",
      windowEnd: "19:00",
    });
    expect(parseSection("followup", {})).toMatchObject({ afterDays: 1, maxPerContact: 1 });
    const autoReply = parseSection("auto_reply", {});
    expect(autoReply.delayMinutes).toBe(120);
    for (const category of AUTO_REPLY_CATEGORIES) expect(autoReply.categories[category]).toBe(true);
    const intelligence = parseSection("intelligence", {});
    expect(intelligence.mode).toBe("rules");
    expect(Object.values(intelligence.overrides).every((v) => v === "rules")).toBe(true);
  });

  it("falls back to defaults for malformed values and rejects unsafe ones", () => {
    expect(parseSection("outreach", { dailyEmailCap: 500 }).dailyEmailCap).toBe(25);
    expect(settingsSchemas.outreach.safeParse({ contactsPerCompany: 5 }).success).toBe(false);
    expect(
      settingsSchemas.outreach.safeParse({ windowStart: "19:00", windowEnd: "09:00" }).success,
    ).toBe(false);
  });
});

describe("routing", () => {
  const base = { search: "", signedIn: true, onboarded: true };

  it("protects app pages", () => {
    expect(decideRoute({ ...base, pathname: "/jobs", signedIn: false }).redirect).toBe(
      "/login?next=%2Fjobs",
    );
  });

  it("sends new users to onboarding and finished users away from it", () => {
    expect(decideRoute({ ...base, pathname: "/dashboard", onboarded: false }).redirect).toBe(
      "/onboarding",
    );
    expect(decideRoute({ ...base, pathname: "/onboarding" }).redirect).toBe("/dashboard");
    expect(decideRoute({ ...base, pathname: "/onboarding", onboarded: false }).redirect).toBeNull();
  });

  it("sends signed-in visitors from the landing page to their work", () => {
    expect(decideRoute({ ...base, pathname: "/" }).redirect).toBe("/dashboard");
    expect(decideRoute({ ...base, pathname: "/", onboarded: false }).redirect).toBe("/onboarding");
    expect(decideRoute({ ...base, pathname: "/", signedIn: false }).redirect).toBeNull();
  });

  it("only follows same-origin next paths", () => {
    expect(safeNext("/activity?tab=drafts")).toBe("/activity?tab=drafts");
    for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "", null]) {
      expect(safeNext(bad)).toBe("/dashboard");
    }
  });
});

describe("outreach mode default", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  const base = { timezone: "Asia/Kolkata", now };
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();

  it("reviews on the trial, even with an old mailbox", () => {
    expect(defaultOutreachMode({ ...base, plan: "trial", gmailConnectedAt: daysAgo(90) }).mode).toBe("review");
  });

  it("reviews while Gmail is new or missing", () => {
    for (const gmailConnectedAt of [null, daysAgo(0), daysAgo(6)]) {
      expect(defaultOutreachMode({ ...base, plan: "allin", gmailConnectedAt }).mode).toBe("review");
    }
  });

  it("sends automatically on paid plans after 7 days", () => {
    expect(defaultOutreachMode({ ...base, plan: "sprint", gmailConnectedAt: daysAgo(7) }).mode).toBe("auto");
    expect(isWarmingUp(daysAgo(7), "Asia/Kolkata", now)).toBe(false);
  });

  it("never overrides the user's choice", () => {
    const trial = { ...base, plan: "trial" as const, gmailConnectedAt: null };
    expect(resolveOutreachMode("auto", trial)).toBe("auto");
    expect(resolveOutreachMode(undefined, trial)).toBe("review");
  });
});

describe("greeting", () => {
  it("follows the user's timezone, not the server's", () => {
    const at = new Date("2026-11-30T04:00:00Z"); // 09:30 in Kolkata
    expect(greeting(at, "Asia/Kolkata")).toBe("Good morning");
    expect(greeting(at, "America/New_York")).toBe("Good evening");
  });
});

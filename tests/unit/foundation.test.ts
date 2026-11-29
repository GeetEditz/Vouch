import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { greeting } from "@/lib/dates";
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
    for (const id of PLAN_IDS) {
      const p = PLANS[id];
      expect(sql).toContain(
        `('${id}', ${p.runsPerDay}, ${p.maxFollowups}, ${p.autopilot}, ${p.dailyEmailCap}, ${p.aiActionsPerDay})`,
      );
    }
  });

  it("never exceed the hard email cap", () => {
    for (const id of PLAN_IDS) expect(PLANS[id].dailyEmailCap).toBeLessThanOrEqual(40);
  });

  it("allow nothing once expired", () => {
    const now = new Date("2026-11-30T00:00:00Z");
    expect(resolvePlan("allin", "2026-11-29T00:00:00Z", now).limits.runsPerDay).toBe(0);
    expect(resolvePlan("allin", "2026-12-01T00:00:00Z", now).limits.runsPerDay).toBe(15);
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
    expect(parseSection("outreach", {})).toMatchObject({
      mode: "auto",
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

  it("only follows same-origin next paths", () => {
    expect(safeNext("/activity?tab=drafts")).toBe("/activity?tab=drafts");
    for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "", null]) {
      expect(safeNext(bad)).toBe("/dashboard");
    }
  });
});

describe("greeting", () => {
  it("follows the user's timezone, not the server's", () => {
    const at = new Date("2026-11-30T04:00:00Z"); // 09:30 in Kolkata
    expect(greeting(at, "Asia/Kolkata")).toBe("Good morning");
    expect(greeting(at, "America/New_York")).toBe("Good evening");
  });
});

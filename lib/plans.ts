/**
 * The single source of plan limits. The database enforces the same numbers from
 * its `plan_limits` table; tests/unit/plans.test.ts keeps the two identical.
 * Adding payments later only needs to set `profiles.plan` and `plan_expires_at`.
 */
export const PLAN_IDS = ["trial", "sprint", "allin", "untilyouland"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export type PlanLimits = {
  runsPerDay: number;
  maxFollowups: number;
  autopilot: boolean;
  dailyEmailCap: number;
  aiActionsPerDay: number;
};

export type Plan = PlanLimits & { id: PlanId; name: string };

export const PLANS: Record<PlanId, Plan> = {
  trial: {
    id: "trial",
    name: "Trial",
    runsPerDay: 4,
    maxFollowups: 1,
    autopilot: true,
    dailyEmailCap: 15,
    aiActionsPerDay: 0,
  },
  sprint: {
    id: "sprint",
    name: "Sprint",
    runsPerDay: 10,
    maxFollowups: 2,
    autopilot: true,
    dailyEmailCap: 30,
    aiActionsPerDay: 100,
  },
  allin: {
    id: "allin",
    name: "All In",
    runsPerDay: 15,
    maxFollowups: 2,
    autopilot: true,
    dailyEmailCap: 40,
    aiActionsPerDay: 200,
  },
  untilyouland: {
    id: "untilyouland",
    name: "Until You Land",
    runsPerDay: 15,
    maxFollowups: 2,
    autopilot: true,
    dailyEmailCap: 40,
    aiActionsPerDay: 200,
  },
};

const NOTHING: PlanLimits = {
  runsPerDay: 0,
  maxFollowups: 0,
  autopilot: false,
  dailyEmailCap: 0,
  aiActionsPerDay: 0,
};

/** An expired plan keeps its name but allows nothing until renewed. */
export function resolvePlan(id: PlanId, expiresAt: string | null, now: Date = new Date()) {
  const plan = PLANS[id];
  const expired = expiresAt !== null && Date.parse(expiresAt) <= now.getTime();
  return { plan, expired, limits: expired ? NOTHING : (plan as PlanLimits) };
}

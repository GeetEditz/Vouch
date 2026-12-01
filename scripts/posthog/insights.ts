/** The dashboards and their insights. Event names are checked against events.ts. */
import type { EventName } from "../../lib/analytics/events.ts";

type Math = "total" | "dau" | "weekly_active" | "monthly_active";
/** `null` means any event. */
type Series = { event: EventName | null; math?: Math; name?: string; where?: [property: string, value: string]; signedIn?: boolean; person?: [property: string, value: string] };

/**
 * Anonymous visits are counted once per page load until the notice is accepted, so
 * people are counted only once signed in (which is when signup_date is known).
 */
const filters = ({ where, signedIn, person }: Series) => [
  ...(where ? [{ type: "event", key: where[0], value: [where[1]], operator: "exact" }] : []),
  ...(person ? [{ type: "person", key: person[0], value: [person[1]], operator: "exact" }] : []),
  ...(signedIn ? [{ type: "person", key: "signup_date", value: "is_set", operator: "is_set" }] : []),
];

const node = (series: Series) => {
  const { event, math = "total", name } = series;
  const properties = filters(series);
  return {
  kind: "EventsNode",
  event,
  name: name ?? event ?? "Any event",
  custom_name: name,
  math,
  ...(properties.length ? { properties } : {}),
  };
};

type Options = { breakdown?: string; interval?: "day" | "week"; days?: number; formula?: string; person?: boolean };

const trend = (series: Series[], options: Options = {}) => ({
  kind: "InsightVizNode",
  source: {
    kind: "TrendsQuery",
    series: series.map(node),
    interval: options.interval ?? "day",
    dateRange: { date_from: `-${options.days ?? 30}d` },
    ...(options.breakdown ? { breakdownFilter: { breakdown: options.breakdown, breakdown_type: options.person ? "person" : "event" } } : {}),
    ...(options.formula ? { trendsFilter: { formula: options.formula } } : {}),
  },
});

const funnel = (events: EventName[], viz: "steps" | "time_to_convert" = "steps") => ({
  kind: "InsightVizNode",
  source: {
    kind: "FunnelsQuery",
    series: events.map((event) => node({ event })),
    dateRange: { date_from: "-30d" },
    funnelsFilter: { funnelWindowInterval: 7, funnelWindowIntervalUnit: "day", funnelVizType: viz },
  },
});

const retention = (from: EventName, to: EventName) => ({
  kind: "InsightVizNode",
  source: {
    kind: "RetentionQuery",
    retentionFilter: { targetEntity: { id: from, type: "events" }, returningEntity: { id: to, type: "events" }, period: "Week", totalIntervals: 8 },
  },
});

export type Insight = { name: string; description: string; query: object };
export type Dashboard = { name: string; description: string; insights: Insight[] };

const insight = (name: string, description: string, query: object): Insight => ({ name, description, query });

export const DASHBOARDS: Dashboard[] = [
  {
    name: "Vouch — Overview",
    description: "Who uses Vouch and what the agent does each day.",
    insights: [
      insight("Active users (day, week, month)", "Signed-in people with any event. Anonymous visitors are left out.", trend([{ event: null, math: "dau", name: "DAU", signedIn: true }, { event: null, math: "weekly_active", name: "WAU", signedIn: true }, { event: null, math: "monthly_active", name: "MAU", signedIn: true }])),
      insight("New signups per day", "signed_up", trend([{ event: "signed_up" }])),
      insight("Active Autopilot users", "People on Autopilot who did something that day.", trend([{ event: null, math: "dau", person: ["autopilot_on", "true"] }])),
      insight("Runs per day, manual and automatic", "run_started by trigger.", trend([{ event: "run_started" }], { breakdown: "trigger" })),
      insight("Emails sent per day", "email_sent", trend([{ event: "email_sent" }])),
      insight("Replies per day", "reply_received", trend([{ event: "reply_received" }])),
    ],
  },
  {
    name: "Vouch — Activation funnel",
    description: "From signing up to a first reply, within seven days.",
    insights: [
      insight("Activation funnel", "Where new people drop off.", funnel(["signed_up", "resume_uploaded", "onboarding_completed", "gmail_connected", "run_started", "email_sent", "reply_received"])),
      insight("Time to activate", "How long the same steps take.", funnel(["signed_up", "resume_uploaded", "onboarding_completed", "gmail_connected", "run_started"], "time_to_convert")),
    ],
  },
  {
    name: "Vouch — Agent health",
    description: "Whether runs succeed and what they cost.",
    insights: [
      insight("Run outcomes", "Completed against failed.", trend([{ event: "run_completed" }, { event: "run_failed" }])),
      insight("People found per run", "run_completed by people_found.", trend([{ event: "run_completed" }], { breakdown: "people_found" })),
      insight("Verified emails per run", "run_completed by verified_emails.", trend([{ event: "run_completed" }], { breakdown: "verified_emails" })),
      insight("Failed runs by stage", "run_failed by stage.", trend([{ event: "run_failed" }], { breakdown: "stage" })),
      insight("Bounce rate", "email_bounced over email_sent.", trend([{ event: "email_bounced" }, { event: "email_sent" }], { formula: "A/B", interval: "week", days: 90 })),
      insight("Needs you per day", "needs_you_created by reason.", trend([{ event: "needs_you_created" }], { breakdown: "reason" })),
      insight("Email lookups by method", "Paid lookups and their cost driver.", trend([{ event: "email_lookup" }], { breakdown: "method" })),
      insight("Email lookups by result", "How often a lookup yields a verified address.", trend([{ event: "email_lookup" }], { breakdown: "result" })),
    ],
  },
  {
    name: "Vouch — Outcomes",
    description: "Replies and referrals.",
    insights: [
      insight("Reply rate", "reply_received over email_sent.", trend([{ event: "reply_received" }, { event: "email_sent" }], { formula: "A/B", interval: "week", days: 90 })),
      insight("Positive reply rate", "Positive replies over email_sent.", trend([{ event: "reply_received", where: ["sentiment", "positive"] }, { event: "email_sent" }], { formula: "A/B", interval: "week", days: 90 })),
      insight("Referrals confirmed per week", "referral_confirmed", trend([{ event: "referral_confirmed" }], { interval: "week", days: 90 })),
      insight("Replies by category", "What people ask about.", trend([{ event: "reply_received" }], { breakdown: "categories", interval: "week", days: 90 })),
    ],
  },
  {
    name: "Vouch — Retention",
    description: "Whether people come back.",
    insights: [
      insight("Weekly retention", "Of people who signed up, how many start runs in later weeks.", retention("signed_up", "run_started")),
      insight("Stickiness (DAU over MAU)", "How many monthly users come on a given day.", trend([{ event: null, math: "dau", signedIn: true }, { event: null, math: "monthly_active", signedIn: true }], { formula: "A/B" })),
    ],
  },
  {
    name: "Vouch — Monetisation",
    description: "Placeholder until billing exists.",
    insights: [
      insight("Upgrade funnel", "Viewing plans to buying one.", funnel(["upgrade_viewed", "plan_selected", "plan_purchased"])),
      insight("People by plan", "Active people split by plan.", trend([{ event: null, math: "monthly_active" }], { breakdown: "plan", person: true })),
    ],
  },
];

import { z } from "zod";

/**
 * Shapes and defaults for the jsonb columns of `settings`. A new user's row is
 * `{}` in every column; parsing it yields the defaults below.
 */

export const AUTO_REPLY_CATEGORIES = [
  "talent_details",
  "email_source",
  "application_next_step",
  "resume",
  "job_details",
  "connect_further",
  "confirmations",
  "assessments",
] as const;
export type AutoReplyCategory = (typeof AUTO_REPLY_CATEGORIES)[number];

export const REPLY_DELAY_MINUTES = [30, 60, 120, 240, 480, 1440] as const;
export const FOLLOWUP_AFTER_DAYS = [1, 2, 3, 5, 7] as const;

export const DEFAULT_SNIPPETS: Record<AutoReplyCategory, string> = {
  talent_details:
    "Current CTC: {{current_ctc}}\nExpected CTC: {{expected_ctc}}\nNotice period: {{notice_period}}\nLocation: {{current_location}}",
  email_source: "I found your work email while looking for people on the team at {{company_name}}.",
  application_next_step: "Thank you. I'll follow the next step you shared and complete the application.",
  resume: "I've attached my resume.",
  job_details: "The role is {{job_title}} at {{company_name}}: {{job_link}}",
  connect_further: "Happy to connect. My availability: {{availability}}.",
  confirmations: "Yes, I'm interested and would like to take this forward.",
  assessments: "Thanks, I've received the assessment and will complete it within the timeline shared.",
};

const flags = z.object(
  Object.fromEntries(AUTO_REPLY_CATEGORIES.map((c) => [c, z.boolean().default(true)])) as Record<
    AutoReplyCategory,
    z.ZodDefault<z.ZodBoolean>
  >,
);

const snippets = z.object(
  Object.fromEntries(
    AUTO_REPLY_CATEGORIES.map((c) => [c, z.string().max(2000).default(DEFAULT_SNIPPETS[c])]),
  ) as Record<AutoReplyCategory, z.ZodDefault<z.ZodString>>,
);

export const autoReplySchema = z.object({
  enabled: z.boolean().default(true),
  delayMinutes: z.literal([...REPLY_DELAY_MINUTES]).default(120),
  categories: flags.prefault({}),
  snippets: snippets.prefault({}),
  /** Hard to take back, so asked first unless the user says otherwise. */
  shareCtc: z.boolean().default(false),
  sharePhone: z.boolean().default(false),
});

export const followupSchema = z.object({
  enabled: z.boolean().default(true),
  afterDays: z.literal([...FOLLOWUP_AFTER_DAYS]).default(1),
  maxPerContact: z.literal([1, 2]).default(1),
});

export const autopilotSchema = z.object({
  mode: z.enum(["autopilot", "manual"]).default("autopilot"),
  minScore: z.number().int().min(0).max(100).default(70),
  targetRoles: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  locations: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  remote: z.boolean().default(true),
  /** null means "as many as the plan allows". */
  maxRunsPerDay: z.number().int().min(1).max(15).nullable().default(null),
});

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");

export const outreachSchema = z
  .object({
    /** Unset until the user picks one; lib/outreach-mode.ts supplies the default. */
    mode: z.enum(["review", "auto"]).optional(),
    contactsPerCompany: z.number().int().min(1).max(4).default(4),
    windowStart: clock.default("09:00"),
    windowEnd: clock.default("19:00"),
    weekdaysOnly: z.boolean().default(true),
    dailyEmailCap: z.number().int().min(1).max(40).default(25),
    /** Optional sentences added to referrals to managers and recruiters. */
    managerLine: z.string().trim().max(200).default(""),
    recruiterLine: z.string().trim().max(200).default(""),
    /** Mail the evening summary to the user's own address. */
    emailSummary: z.boolean().default(false),
  })
  .refine((v) => v.windowStart < v.windowEnd, {
    message: "The window must end after it starts",
    path: ["windowEnd"],
  });

export const ENGINE_FEATURES = [
  "resume",
  "matching",
  "jobPage",
  "emailWriting",
  "replyClassification",
  "autoReply",
] as const;
export type EngineFeature = (typeof ENGINE_FEATURES)[number];

const engineChoice = z.enum(["rules", "ai"]).default("rules");

export const intelligenceSchema = z.object({
  mode: z.enum(["rules", "ai"]).default("rules"),
  overrides: z
    .object(
      Object.fromEntries(ENGINE_FEATURES.map((f) => [f, engineChoice])) as Record<
        EngineFeature,
        typeof engineChoice
      >,
    )
    .prefault({}),
});

export const settingsSchemas = {
  auto_reply: autoReplySchema,
  followup: followupSchema,
  autopilot: autopilotSchema,
  outreach: outreachSchema,
  intelligence: intelligenceSchema,
} as const;

export type SettingsSection = keyof typeof settingsSchemas;
export type Settings = { [K in SettingsSection]: z.output<(typeof settingsSchemas)[K]> };

/** Reads a stored section, falling back to defaults if it is missing or malformed. */
export function parseSection<K extends SettingsSection>(section: K, value: unknown): Settings[K] {
  const schema = settingsSchemas[section];
  const parsed = schema.safeParse(value ?? {});
  return (parsed.success ? parsed.data : schema.parse({})) as Settings[K];
}

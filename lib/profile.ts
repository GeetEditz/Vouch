import { z } from "zod";

const text = (max: number) => z.string().trim().max(max).default("");
const httpUrl = z
  .union([z.literal(""), z.url({ protocol: /^https?$/, error: "Use a full link, starting with https://" })])
  .default("");

export const backgroundSchema = z.object({
  skills: z.array(z.string().trim().min(1).max(40)).max(60).default([]),
  /** Mentioned as "familiar with"; counts half in matching until promoted. */
  familiarSkills: z.array(z.string().trim().min(1).max(40)).max(60).default([]),
  work: z
    .array(z.object({ title: text(100), company: text(100), period: text(60) }))
    .max(20)
    .default([]),
  education: z
    .array(z.object({ degree: text(120), school: text(120), year: text(20) }))
    .max(10)
    .default([]),
});

export const linksSchema = z.object({ linkedin: httpUrl, github: httpUrl, portfolio: httpUrl });

export const talentSchema = z.object({
  currentCtc: text(40),
  expectedCtc: text(40),
  noticePeriod: text(40),
  currentLocation: text(80),
  openToRelocation: z.boolean().default(false),
  preferredLocations: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  phone: text(30),
  availability: text(120),
});

export const basicsSchema = z.object({
  fullName: z.string().trim().min(1, "Add your name").max(100),
  headline: text(120),
  experienceYears: z.number().min(0).max(60).nullable(),
  internshipMonths: z.number().int().min(0).max(600),
});

/** Stored jsonb may be partial or old; fall back to empty rather than failing. */
export function readJson<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const parsed = schema.safeParse(value ?? {});
  return parsed.success ? parsed.data : schema.parse({});
}

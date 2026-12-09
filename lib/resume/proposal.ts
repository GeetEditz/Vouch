/**
 * What the parser read is only ever a proposal: it prefills the profile form and
 * nothing changes until the user saves.
 */
import { z } from "zod";

import type { backgroundSchema, basicsSchema, linksSchema } from "../profile";
import type { ResumeFields } from "../rules/resume";

export type Details = {
  basics: z.output<typeof basicsSchema>;
  background: z.output<typeof backgroundSchema>;
  links: z.output<typeof linksSchema>;
};

const text = z.string().default("");
const strings = z.array(z.string()).default([]);

/** The shape stored in `resumes.parsed`. */
export const storedResumeSchema = z.object({
  fileName: z.string().default("resume.pdf"),
  status: z.enum(["ok", "partial", "no_text", "unreadable"]).optional(),
  message: z.string().optional(),
  reviewed: z.boolean().default(false),
  missed: strings,
  /** Skill words the dictionary didn't know; only these are ever logged. */
  unknownSkills: strings,
  fields: z
    .object({
      fullName: text,
      headline: text,
      phone: text,
      location: text,
      links: z.object({ linkedin: text, github: text, portfolio: text }),
      skills: strings,
      familiarSkills: strings,
      experienceYears: z.number().nullable(),
      internshipMonths: z.number().default(0),
      work: z.array(z.object({ title: text, company: text, period: text })).default([]),
      education: z.array(z.object({ degree: text, school: text, year: text })).default([]),
    })
    .optional(),
});

export type StoredResume = z.output<typeof storedResumeSchema>;
type Fields = Pick<ResumeFields, "fullName" | "headline" | "phone" | "location" | "links" | "skills" | "familiarSkills" | "experienceYears" | "internshipMonths" | "work" | "education">;

const cut = (value: string, max: number) => value.trim().slice(0, max);
const link = (value: string, current: string) => (/^https?:\/\//i.test(value) ? value : current);
const tags = (values: string[]) => values.map((v) => cut(v, 40)).filter(Boolean).slice(0, 60);

/** Merges parsed fields over what is saved. A field the parser missed is left alone. */
export function proposeDetails(current: Details, fields: NonNullable<StoredResume["fields"]> | Fields): Details {
  const work = fields.work
    .slice(0, 20)
    .map((w) => ({ title: cut(w.title, 100), company: cut(w.company, 100), period: cut(w.period, 60) }));
  const education = fields.education
    .slice(0, 10)
    .map((e) => ({ degree: cut(e.degree, 120), school: cut(e.school, 120), year: cut(e.year, 20) }));
  const skills = tags(fields.skills);

  return {
    basics: {
      // A name the user already has is theirs; don't replace it with a guess.
      fullName: current.basics.fullName || cut(fields.fullName, 100),
      headline: cut(fields.headline, 120) || current.basics.headline,
      experienceYears:
        fields.experienceYears === null ? current.basics.experienceYears : Math.min(60, Math.max(0, fields.experienceYears)),
      internshipMonths: Math.min(600, Math.max(0, Math.round(fields.internshipMonths))) || current.basics.internshipMonths,
    },
    background: {
      skills: skills.length ? skills : current.background.skills,
      familiarSkills: skills.length ? tags(fields.familiarSkills) : current.background.familiarSkills,
      work: work.length ? work : current.background.work,
      education: education.length ? education : current.background.education,
    },
    links: {
      linkedin: link(fields.links.linkedin, current.links.linkedin),
      github: link(fields.links.github, current.links.github),
      portfolio: link(fields.links.portfolio, current.links.portfolio),
    },
  };
}

/** Phone and city from the resume, only where the person hasn't already typed their own. */
export function proposeTalent<T extends { phone: string; currentLocation: string }>(
  current: T,
  fields: { phone?: string; location?: string },
): T {
  return {
    ...current,
    phone: current.phone || cut(fields.phone ?? "", 30),
    currentLocation: current.currentLocation || cut(fields.location ?? "", 80),
  };
}

/**
 * MatchStore over a service-role client. The client is passed in loosely typed so
 * both Node and Deno builds of supabase-js fit.
 */
import { parseLocations } from "../../../../lib/rules/locations.ts";
import { list, num, obj, str } from "../sources/read.ts";
import type { MatchStore, OpenJob } from "./compute.ts";

type Result = { data: unknown; error: { message: string } | null };
// The subset of the query builder used here.
type Query = PromiseLike<Result> & {
  select(columns: string): Query;
  eq(column: string, value: unknown): Query;
  is(column: string, value: null): Query;
  or(filter: string): Query;
  neq(column: string, value: unknown): Query;
  in(column: string, values: readonly string[]): Query;
  order(column: string): Query;
  range(from: number, to: number): Query;
  maybeSingle(): Query;
  upsert(rows: object[]): Query;
  delete(): Query;
};
export type MatchClient = { from(table: string): unknown };

const strings = (value: unknown) => list(value).map(str).filter(Boolean);

function read(result: Result): unknown {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

/** IN() lists are sent in the URL, so keep each one short. */
const chunks = <T>(values: T[], size = 100) =>
  Array.from({ length: Math.ceil(values.length / size) }, (_, i) => values.slice(i * size, (i + 1) * size));

export function supabaseMatchStore(client: MatchClient): MatchStore {
  const table = (name: string) => client.from(name) as Query;

  return {
    async profile(userId) {
      const [profileResult, settingsResult] = await Promise.all([
        table("profiles").select("headline, experience_years, internship_months, background, talent").eq("id", userId).maybeSingle(),
        table("settings").select("autopilot").eq("user_id", userId).maybeSingle(),
      ]);
      const row = read(profileResult);
      if (!row) return null;
      const profile = obj(row);
      const background = obj(profile.background);
      const talent = obj(profile.talent);
      const autopilot = obj(obj(read(settingsResult)).autopilot);
      const preferred = strings(autopilot.locations).length ? strings(autopilot.locations) : strings(talent.preferredLocations);
      const current = str(talent.currentLocation);

      return {
        skills: strings(background.skills),
        familiarSkills: strings(background.familiarSkills),
        experienceYears: num(profile.experience_years ?? undefined) ?? null,
        internshipMonths: num(profile.internship_months) ?? 0,
        targetRoles: strings(autopilot.targetRoles),
        headline: str(profile.headline),
        // Someone who won't relocate and named no places is matched where they are.
        locations: preferred.length || talent.openToRelocation === true || !parseLocations([current]).cities.length ? preferred : [current],
        remoteOk: autopilot.remote !== false,
        // Blocked companies are enforced in the database, for the feed and for runs.
        blockedNames: [],
        blockedDomains: [],
      };
    },

    async openJobs(userId, from, limit) {
      const viewer = obj(read(await table("profiles").select("is_demo").eq("id", userId).maybeSingle()));
      let query = table("jobs")
          .select("id, title, locations, remote, exp_min, exp_max, skills, description, posted_at, ingested_at, expires_at, created_by, companies(name, domain)")
          .is("closed_at", null)
          .or(`created_by.is.null,created_by.eq.${userId}`)
          .order("id")
          .range(from, from + limit - 1);
      if (viewer.is_demo !== true) query = query.eq("is_demo", false);
      const rows = read(await query);
      return list(rows).map((item): OpenJob => {
        const job = obj(item);
        const company = obj(job.companies);
        const expires = Date.parse(str(job.expires_at));
        return {
          id: str(job.id),
          pinned: str(job.created_by) === userId,
          title: str(job.title),
          companyName: str(company.name),
          companyDomain: str(company.domain) || null,
          locations: strings(job.locations),
          remote: typeof job.remote === "boolean" ? job.remote : null,
          expMin: typeof job.exp_min === "number" ? job.exp_min : null,
          expMax: typeof job.exp_max === "number" ? job.exp_max : null,
          skills: strings(job.skills),
          description: str(job.description) || null,
          postedAt: str(job.posted_at) || null,
          firstSeenAt: str(job.ingested_at) || null,
          closed: !Number.isNaN(expires) && expires <= Date.now(),
        };
      });
    },

    async upsert(userId, rows) {
      read(await table("job_matches").upsert(rows.map((row) => ({ ...row, user_id: userId, engine: "rules", computed_at: new Date().toISOString() }))));
    },

    async remove(userId, jobIds) {
      for (const ids of chunks(jobIds)) {
        read(await table("job_matches").delete().eq("user_id", userId).in("job_id", ids));
      }
    },
  };
}

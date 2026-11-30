import "server-only";

import { logError } from "@/lib/log";
import { parseAtsLink } from "@/lib/jobs/ats-link";
import { matchJob } from "@/lib/rules/matcher";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { supabaseMatchStore } from "@/supabase/functions/_shared/matching/supabase-store";
import { normaliseJob } from "@/supabase/functions/_shared/sources/normalise";

export type UserJob = {
  url: string;
  externalId: string;
  title: string;
  company: string;
  location: string;
  description: string;
};

/**
 * Saves a job the user pasted, private to them, and scores it. If the job is
 * already known, it's matched rather than copied. Call only after authorising.
 */
export async function saveUserJob(userId: string, input: UserJob): Promise<{ existed: boolean; jobId: string } | null> {
  const admin = createAdminClient();
  const asUser = await createClient();

  // Row level security limits this to jobs the user may see.
  const ats = parseAtsLink(input.url);
  let found = (await asUser.from("jobs").select("id").eq("url", input.url).limit(1)).data?.[0];
  if (!found && ats?.externalId) {
    found = (await asUser.from("jobs").select("id").eq("source", ats.provider).eq("external_id", ats.externalId).limit(1)).data?.[0];
  }

  const normalised = normaliseJob({
    externalId: input.externalId,
    title: input.title,
    company: input.company,
    locations: input.location.split(",").map((part) => part.trim()).filter(Boolean),
    description: input.description || undefined,
    url: input.url,
  });

  let jobId = found?.id;
  if (!jobId) {
    const companyId = await companyFor(userId, normalised.company);
    if (!companyId) return null;
    const inserted = await admin
      .from("jobs")
      .upsert(
        {
          source: "manual",
          external_id: input.externalId,
          created_by: userId,
          company_id: companyId,
          title: normalised.title,
          locations: normalised.locations,
          remote: normalised.remote,
          exp_min: normalised.expMin,
          exp_max: normalised.expMax,
          skills: normalised.skills,
          description: normalised.description,
          url: input.url,
          fingerprint: normalised.fingerprint,
          closed_at: null,
          verified_at: new Date().toISOString(),
        },
        { onConflict: "source,external_id" },
      )
      .select("id")
      .single();
    if (inserted.error) {
      logError("save_user_job", { code: inserted.error.code });
      return null;
    }
    jobId = inserted.data.id;
  }

  // The user chose this job, so it is listed even if the matcher wouldn't offer it.
  const profile = await supabaseMatchStore(admin).profile(userId);
  if (profile) {
    const match = matchJob(
      profile,
      {
        title: normalised.title,
        companyName: normalised.company,
        companyDomain: null,
        locations: normalised.locations,
        remote: normalised.remote,
        expMin: normalised.expMin,
        expMax: normalised.expMax,
        skills: normalised.skills,
        description: normalised.description,
        postedAt: null,
        firstSeenAt: new Date().toISOString(),
        closed: false,
      },
      new Date(),
    );
    const { error } = await admin.from("job_matches").upsert({
      user_id: userId,
      job_id: jobId,
      score: match.score,
      matched_skills: match.matchedSkills,
      reasons: match.reason,
    });
    if (error) logError("save_user_job_match", { code: error.code });
  }

  return { existed: Boolean(found), jobId };
}

/** A public company of that name if there is one, else one private to this user. */
async function companyFor(userId: string, name: string): Promise<string | null> {
  const admin = createAdminClient();
  const exact = name.replace(/[\\%_]/g, "\\$&");
  const { data } = await admin
    .from("companies")
    .select("id, created_by")
    .ilike("name", exact)
    .eq("is_demo", false)
    .or(`created_by.is.null,created_by.eq.${userId}`)
    .limit(2);
  const existing = data?.find((c) => c.created_by === null) ?? data?.[0];
  if (existing) return existing.id;

  const created = await admin.from("companies").insert({ name, created_by: userId }).select("id").single();
  if (created.error) logError("save_user_company", { code: created.error.code });
  return created.data?.id ?? null;
}

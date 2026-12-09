import "server-only";

import type { getProfile } from "@/lib/data/shell";
import { backgroundSchema, linksSchema, readJson, talentSchema } from "@/lib/profile";
import { proposeDetails, proposeTalent, storedResumeSchema, type Details } from "@/lib/resume/proposal";
import { createClient } from "@/lib/supabase/server";

/** Everything the resume card and the details form need, on Profile and in onboarding. */
export async function getResumeView(profile: Awaited<ReturnType<typeof getProfile>>) {
  const supabase = await createClient();
  const { data: resume } = await supabase
    .from("resumes")
    .select("id, storage_path, parsed")
    .eq("user_id", profile.id)
    .eq("is_active", true)
    .maybeSingle();
  // A short-lived link; the bucket itself is private.
  const signed = resume
    ? await supabase.storage.from("resumes").createSignedUrl(resume.storage_path, 60 * 10)
    : null;
  const stored = resume ? storedResumeSchema.safeParse(resume.parsed).data : undefined;

  const initial: Details = {
    basics: {
      fullName: profile.full_name,
      headline: profile.headline,
      experienceYears: profile.experience_years,
      internshipMonths: profile.internship_months,
    },
    background: readJson(backgroundSchema, profile.background),
    links: readJson(linksSchema, profile.links),
  };
  const pending = stored && !stored.reviewed ? stored : undefined;
  const talent = readJson(talentSchema, profile.talent);
  // From the stored resume even after the details are saved, since the Talent step comes later.
  const proposedTalent = stored?.fields ? proposeTalent(talent, stored.fields) : undefined;

  let note = "A PDF of up to 5 MB. Vouch reads it and suggests your details for you to check.";
  if (pending?.status === "unreadable") {
    note = `${pending.message ?? "We couldn’t read this PDF."} You can fill in your details by hand.`;
  } else if (pending?.status === "no_text") {
    note = "This PDF has no readable text (it may be a scan). Fill in your details by hand.";
  } else if (pending?.fields) {
    const missed = pending.missed.length ? ` We couldn’t find: ${pending.missed.join(", ")}.` : "";
    note = `We filled in your details from the resume. Check them and press Save.${missed}`;
  }

  return {
    // Changes with each upload, so the form restarts from the new proposal.
    key: resume?.id ?? "none",
    fileName: resume ? (stored?.fileName ?? "resume.pdf") : null,
    viewUrl: signed?.data?.signedUrl ?? null,
    note,
    initial,
    proposed: pending?.fields ? proposeDetails(initial, pending.fields) : undefined,
    talent,
    // Only when the resume added something, so an untouched form isn't marked as changed.
    proposedTalent: proposedTalent && JSON.stringify(proposedTalent) !== JSON.stringify(talent) ? proposedTalent : undefined,
  };
}

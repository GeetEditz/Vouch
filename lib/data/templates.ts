import "server-only";

import type { getProfile } from "@/lib/data/shell";
import { experienceLine } from "@/lib/experience-line";
import { backgroundSchema, readJson } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TEMPLATES } from "@/lib/templates";

/** The user's templates (or the defaults) and sample values for the preview. */
export async function getTemplatesView(profile: Awaited<ReturnType<typeof getProfile>>) {
  const supabase = await createClient();
  const { data } = await supabase.from("templates").select("kind, subject, body, attach_resume, ai_personalise");

  const background = readJson(backgroundSchema, profile.background);
  const template = (kind: "referral" | "followup") => {
    const found = data?.find((t) => t.kind === kind);
    return {
      subject: found?.subject ?? DEFAULT_TEMPLATES[kind].subject,
      body: found?.body ?? DEFAULT_TEMPLATES[kind].body,
      attachResume: found?.attach_resume ?? kind === "referral",
      aiPersonalise: found?.ai_personalise ?? kind === "referral",
    };
  };

  return {
    initial: { referral: template("referral"), followup: template("followup") },
    sample: {
      employee_name: "Priya Iyer",
      employee_first_name: "Priya",
      job_title: "Frontend Engineer",
      company_name: "Northwind Labs",
      job_link: "https://careers.northwind.example/jobs/1",
      my_name: profile.full_name || "Your Name",
      my_headline: profile.headline || "Software Engineer",
      experience_line: experienceLine({
        headline: profile.headline,
        experienceYears: profile.experience_years,
        internshipMonths: profile.internship_months,
        work: background.work,
        education: background.education,
      }),
    },
  };
}

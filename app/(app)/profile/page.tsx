import type { Metadata } from "next";

import { PageHeader } from "@/components/app/page-header";
import { getProfile } from "@/lib/data/shell";
import { backgroundSchema, linksSchema, readJson, talentSchema } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

import { AccountCard } from "./account-card";
import { DetailsForm } from "./details-form";
import { ResumeCard } from "./resume-card";
import { TalentForm } from "./talent-form";

export const metadata: Metadata = { title: "Profile" };

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-xl border bg-card p-6">
      <h2 id={id} className="font-semibold">
        {title}
      </h2>
      {note ? <p className="mt-1 text-sm text-muted-foreground">{note}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function ProfilePage() {
  const profile = await getProfile();
  const supabase = await createClient();
  const { data: resume } = await supabase
    .from("resumes")
    .select("storage_path, parsed")
    .eq("user_id", profile.id)
    .eq("is_active", true)
    .maybeSingle();

  // A short-lived link; the bucket itself is private.
  const signed = resume
    ? await supabase.storage.from("resumes").createSignedUrl(resume.storage_path, 60 * 10)
    : null;
  const parsed = resume?.parsed;
  const fileName =
    parsed && typeof parsed === "object" && !Array.isArray(parsed) && typeof parsed.fileName === "string"
      ? parsed.fileName
      : resume
        ? "resume.pdf"
        : null;

  const timezones = Intl.supportedValuesOf("timeZone");
  if (!timezones.includes(profile.timezone)) timezones.unshift(profile.timezone);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Profile" />
      <ResumeCard fileName={fileName} viewUrl={signed?.data?.signedUrl ?? null} />
      <Section id="details" title="Your details">
        <DetailsForm
          initial={{
            basics: {
              fullName: profile.full_name,
              headline: profile.headline,
              experienceYears: profile.experience_years,
            },
            background: readJson(backgroundSchema, profile.background),
            links: readJson(linksSchema, profile.links),
          }}
        />
      </Section>
      <Section id="talent" title="Talent details" note="The agent only shares what you fill in here.">
        <TalentForm initial={readJson(talentSchema, profile.talent)} />
      </Section>
      <Section id="account" title="Account">
        <AccountCard email={profile.email} timezone={profile.timezone} timezones={timezones} />
      </Section>
    </div>
  );
}

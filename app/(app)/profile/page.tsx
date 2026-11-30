import type { Metadata } from "next";

import { AnalyticsChoice } from "@/components/analytics/consent";
import { PageHeader } from "@/components/app/page-header";
import { getResumeView } from "@/lib/data/resume";
import { getProfile } from "@/lib/data/shell";
import { readJson, talentSchema } from "@/lib/profile";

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
  const resume = await getResumeView(profile);

  const timezones = Intl.supportedValuesOf("timeZone");
  if (!timezones.includes(profile.timezone)) timezones.unshift(profile.timezone);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Profile" />
      <ResumeCard fileName={resume.fileName} viewUrl={resume.viewUrl} note={resume.note} />
      <Section id="details" title="Your details">
        <DetailsForm key={resume.key} initial={resume.initial} proposed={resume.proposed} />
      </Section>
      <Section id="talent" title="Talent details" note="The agent only shares what you fill in here.">
        <TalentForm initial={readJson(talentSchema, profile.talent)} />
      </Section>
      <Section id="account" title="Account">
        <AccountCard email={profile.email} timezone={profile.timezone} timezones={timezones} />
      </Section>
      <Section id="analytics" title="Analytics">
        <AnalyticsChoice />
      </Section>
    </div>
  );
}

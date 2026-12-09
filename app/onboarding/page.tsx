import type { Metadata } from "next";

import { TrackView } from "@/components/analytics/track";
import { AccountsTab } from "@/app/(app)/configure/accounts-tab";
import { AutopilotTab } from "@/app/(app)/configure/autopilot-tab";
import { BlockedTab } from "@/app/(app)/configure/blocked-tab";
import { TemplatesTab } from "@/app/(app)/configure/templates-tab";
import { DetailsForm } from "@/app/(app)/profile/details-form";
import { ResumeCard } from "@/app/(app)/profile/resume-card";
import { TalentForm } from "@/app/(app)/profile/talent-form";
import { Wordmark } from "@/components/app/wordmark";
import { buttonVariants } from "@/components/ui/button";
import { getResumeView } from "@/lib/data/resume";
import { getProfile } from "@/lib/data/shell";
import { gmailConfig } from "@/lib/gmail/config";
import { getTemplatesView } from "@/lib/data/templates";
import { resolvePlan } from "@/lib/plans";
import { backgroundSchema, readJson } from "@/lib/profile";
import { param, type SearchParams } from "@/lib/query";
import { parseSection } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { Tour, TourButton } from "@/components/app/tour";
import { ONBOARDING_TOURS } from "@/lib/tours";

import { SkipButton } from "./skip-button";
import { StartAgent } from "./start-agent";

export const metadata: Metadata = { title: "Set up" };

const STEPS = [
  { title: "Resume", note: "Upload it, then check what we read." },
  { title: "Job preferences", note: "Suggested from your resume. Change anything, then press Save." },
  { title: "Talent details", note: "Optional. For your own records." },
  { title: "Gmail", note: "Emails are sent from your own account." },
  { title: "Templates", note: "What your referral and follow-up emails say." },
  { title: "Start", note: "Choose how jobs are picked." },
] as const;

type Profile = Awaited<ReturnType<typeof getProfile>>;

async function ResumeStep({ profile }: { profile: Profile }) {
  const resume = await getResumeView(profile);
  return (
    <>
      <div data-tour="resume">
        <ResumeCard fileName={resume.fileName} viewUrl={resume.viewUrl} note={resume.note} />
      </div>
      <div data-tour="details" className="rounded-xl border bg-card p-6">
        <DetailsForm key={resume.key} initial={resume.initial} proposed={resume.proposed} />
      </div>
    </>
  );
}

async function TalentStep({ profile }: { profile: Profile }) {
  const resume = await getResumeView(profile);
  return (
    <div data-tour="talent" className="rounded-xl border bg-card p-6">
      <TalentForm key={resume.key} initial={resume.talent} proposed={resume.proposedTalent} />
    </div>
  );
}

async function PreferencesStep({ profile }: { profile: Profile }) {
  const supabase = await createClient();
  const [settings, blocked, companies] = await Promise.all([
    supabase.from("settings").select("autopilot").eq("user_id", profile.id).single(),
    supabase.from("blocked_companies").select("id, name, domain").order("created_at"),
    supabase.from("companies").select("name").order("name").limit(500),
  ]);
  const saved = parseSection("autopilot", settings.data?.autopilot);
  // The city on the resume counts too, since the Talent step comes after this one.
  const resume = await getResumeView(profile);
  const here = (resume.proposedTalent ?? resume.talent).currentLocation;
  const proposed = {
    ...saved,
    targetRoles: saved.targetRoles.length || !profile.headline ? saved.targetRoles : [profile.headline.slice(0, 80)],
    locations: saved.locations.length || !here ? saved.locations : [here],
  };
  const employer = readJson(backgroundSchema, profile.background).work.find((job) => /present|current/i.test(job.period))?.company;
  const alreadyBlocked = blocked.data?.some((b) => b.name.toLowerCase() === employer?.toLowerCase());

  return (
    <>
      <div data-tour="preferences" className="rounded-xl border bg-card p-6">
        <AutopilotTab
          setup
          initial={saved}
          proposed={proposed}
          planRuns={resolvePlan(profile.plan, profile.plan_expires_at).limits.runsPerDay}
        />
      </div>
      <div data-tour="blocked" className="space-y-6">
        <h2 className="font-semibold">Companies to avoid</h2>
        <BlockedTab
          blocked={blocked.data ?? []}
          companies={(companies.data ?? []).map((c) => c.name)}
          suggestion={employer && !alreadyBlocked ? employer : null}
        />
      </div>
    </>
  );
}

async function GmailStep() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("connected_accounts")
    .select("email, scopes, status")
    .eq("provider", "google")
    .maybeSingle();
  return (
    <div data-tour="gmail">
      <AccountsTab gmail={data} canConnect={gmailConfig() !== null} />
    </div>
  );
}

async function TemplatesStep({ profile }: { profile: Profile }) {
  const view = await getTemplatesView(profile);
  return (
    <div data-tour="templates">
      <TemplatesTab initial={view.initial} sample={view.sample} aiEmail={false} />
    </div>
  );
}

async function StartStep({ profile }: { profile: Profile }) {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("autopilot, outreach, followup").eq("user_id", profile.id).single();
  const { limits } = resolvePlan(profile.plan, profile.plan_expires_at);
  const autopilot = parseSection("autopilot", data?.autopilot);
  const contacts = parseSection("outreach", data?.outreach).contactsPerCompany;
  const runs = Math.min(autopilot.maxRunsPerDay ?? limits.runsPerDay, limits.runsPerDay);
  const followup = parseSection("followup", data?.followup);
  const days = `${followup.afterDays} ${followup.afterDays === 1 ? "day" : "days"}`;
  const summary = `Every day Vouch will draft requests to up to ${contacts} ${contacts === 1 ? "person" : "people"} at up to ${runs} ${runs === 1 ? "company" : "companies"}, for you to approve${followup.enabled ? `, and a follow-up after ${days}` : ""}.`;

  return (
    <div data-tour="start" className="rounded-xl border bg-card p-6">
      <StartAgent initial={autopilot.mode} summary={summary} />
    </div>
  );
}

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const profile = await getProfile();
  const requested = Number(param(await searchParams, "step"));
  const step = Number.isInteger(requested) && requested >= 1 && requested <= STEPS.length ? requested : 1;
  const current = STEPS[step - 1]!;

  // Plain links, so the browser warns before leaving with unsaved changes.
  const link = (to: number) => `/onboarding?step=${to}`;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <Wordmark className="text-2xl" />
        <div className="flex items-center gap-2">
          <TourButton id={`onboarding-${step}`} label="Show me how" />
          <SkipButton />
        </div>
      </header>
      <Tour key={step} id={`onboarding-${step}`} steps={ONBOARDING_TOURS[step - 1]!} seen={profile.tours_seen.includes(`onboarding-${step}`)} />
      {/* Reaching a step means the one before it is done. */}
      {step > 1 ? <TrackView event="onboarding_step_completed" properties={{ step: step - 1, step_name: STEPS[step - 2]!.title }} /> : null}
      <nav aria-label="Setup steps">
        <ol className="flex gap-1">
          {STEPS.map((item, index) => (
            <li key={item.title} className="flex-1">
              <a
                href={link(index + 1)}
                aria-current={index + 1 === step ? "step" : undefined}
                className={cn("block border-t-4 pt-2 text-sm", index < step ? "border-primary" : "border-border text-muted-foreground")}
              >
                <span className="num">{index + 1}</span>
                <span className={cn("ml-1.5", index + 1 === step ? "font-medium max-sm:sr-only" : "sr-only md:not-sr-only md:ml-1.5")}>
                  {item.title}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{current.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{current.note}</p>
      </div>

      {step === 1 ? <ResumeStep profile={profile} /> : null}
      {step === 2 ? <PreferencesStep profile={profile} /> : null}
      {step === 3 ? <TalentStep profile={profile} /> : null}
      {step === 4 ? <GmailStep /> : null}
      {step === 5 ? <TemplatesStep profile={profile} /> : null}
      {step === 6 ? <StartStep profile={profile} /> : null}

      <div className="flex justify-between gap-3 border-t pt-4">
        {step > 1 ? (
          <a href={link(step - 1)} className={buttonVariants({ variant: "outline" })}>
            Back
          </a>
        ) : (
          <span />
        )}
        {step < STEPS.length ? (
          <a href={link(step + 1)} className={buttonVariants()}>
            Continue
          </a>
        ) : null}
      </div>
    </main>
  );
}

import type { Metadata } from "next";

import { PageHeader } from "@/components/app/page-header";
import { FaqAccordion, type FaqItem } from "@/components/ui/faq-accordion";
import { publicEnv } from "@/lib/env";
import { PLAN_IDS, PLANS } from "@/lib/plans";

export const metadata: Metadata = { title: "Help" };

const FAQ: FaqItem[] = [
  {
    question: "How do runs and limits work?",
    answer: (
      <>
        <p>
          One run is one job: Vouch looks for up to four people at that company and asks them for a
          referral. The count resets at midnight in your timezone.
        </p>
        <ul className="num">
          {PLAN_IDS.map((id) => (
            <li key={id}>
              {PLANS[id].name}: {PLANS[id].runsPerDay} runs, up to {PLANS[id].dailyEmailCap} emails a
              day
            </li>
          ))}
        </ul>
        <p>A newly connected Gmail account starts lower and warms up over its first week.</p>
      </>
    ),
  },
  {
    question: "How are people and email addresses found?",
    answer: (
      <p>
        Vouch searches public web results for people at the company, then checks each work email with
        a verification service. Only verified addresses are ever emailed.
      </p>
    ),
  },
  {
    question: "What happens to my data?",
    answer: (
      <p>
        You can only see your own records. Vouch can send from your Gmail but can’t read it.
      </p>
    ),
  },
  {
    question: "How do I disconnect Gmail?",
    answer: (
      <p>
        Open Configure, then Connected Accounts, and choose Disconnect. You can also remove access
        from{" "}
        <a
          className="underline underline-offset-4"
          href="https://myaccount.google.com/permissions"
          target="_blank"
          rel="noopener noreferrer"
        >
          your Google account permissions
        </a>
        .
      </p>
    ),
  },
  {
    question: "How do I stop the agent?",
    answer: (
      <>
        <p>
          Use the pause button next to “Autopilot on” in the header. Nothing new runs or sends until
          you resume.
        </p>
        <p>
          To also cancel everything already scheduled, use “Stop everything” on the Configure page.
        </p>
        <p>
          Replies arrive in your own Gmail. If someone says no or asks you to stop, open the run in Activity and mark it,
          so Vouch stops following up and, for “stop”, never emails them again.
        </p>
      </>
    ),
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Help" />
      <FaqAccordion items={FAQ} />
      <p className="mt-6 text-sm">
        Still stuck? Write to{" "}
        <a className="underline underline-offset-4" href={`mailto:${publicEnv.supportEmail}`}>
          {publicEnv.supportEmail}
        </a>
        .
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        Interface parts from Aceternity UI, ObsidianUI, Skiper UI and Vengeance UI.
      </p>
    </div>
  );
}

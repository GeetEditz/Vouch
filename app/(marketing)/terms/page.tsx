import type { Metadata } from "next";

import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Terms of Service" };

const SECTIONS: [string, string[]][] = [
  [
    "What Vouch does",
    [
      "Vouch helps you ask for job referrals. It matches openings to your resume, looks for people at the company, checks their work email addresses and drafts messages for you.",
      "Messages are sent from your own Gmail account. Vouch cannot read your mail.",
    ],
  ],
  [
    "Your responsibility",
    [
      "You are the sender of every email. Read each draft before approving it and send only what is true about you.",
      "Follow the laws that apply to you, including rules about unsolicited email. If someone says no or asks you to stop, record it in Vouch and do not contact them again.",
      "Do not use Vouch to harass, mislead or spam anyone, or to apply as someone else.",
    ],
  ],
  [
    "No promises of results",
    [
      "Vouch cannot guarantee a reply, a referral, an interview or a job. Job listings and contact details come from public and third-party sources and may be wrong or out of date.",
      "The service is provided as it is, may change or be interrupted, and is still being built.",
    ],
  ],
  [
    "Your account",
    [
      "You can delete your account at any time in Profile, which removes your profile, resume, runs and emails.",
      "We may limit or close an account that is used to harm others or the service.",
    ],
  ],
];

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- public pages must not import next/link */}
      <a href="/" className="text-sm underline underline-offset-4">
        Vouch
      </a>
      <h1 className="mt-6 text-3xl font-bold tracking-tight">Terms of Service</h1>
      <p className="mt-3">By using Vouch you agree to these terms. Last updated 1 December 2026.</p>
      {SECTIONS.map(([title, paragraphs]) => (
        <section key={title}>
          <h2 className="mt-8 font-semibold">{title}</h2>
          {paragraphs.map((paragraph) => (
            <p key={paragraph} className="mt-2">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      {publicEnv.supportEmail.endsWith("@example.com") ? null : (
        <p className="mt-8">
          Questions:{" "}
          <a className="underline underline-offset-4" href={`mailto:${publicEnv.supportEmail}`}>
            {publicEnv.supportEmail}
          </a>
        </p>
      )}
    </main>
  );
}

import type { Metadata } from "next";

import { AnalyticsChoice } from "@/components/analytics/consent";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Privacy" };

const COLLECTED = [
  "Which pages and buttons are used, without the words on them",
  "Steps such as uploading a resume, starting a run or getting a reply, as counts and categories",
  "Your plan, whether Gmail is connected, your target roles, experience range and city",
  "Errors in the app, with email addresses and phone numbers removed",
  "If you accept: recordings of how screens are used, with all text and inputs masked",
];

const NEVER = [
  "Email addresses, yours or anyone’s",
  "Names of people Vouch found",
  "Email subjects or messages",
  "Resume text, salary or phone numbers",
  "Passwords or access tokens",
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- public pages must not import next/link */}
      <a href="/" className="text-sm underline underline-offset-4">
        Vouch
      </a>
      <h1 className="mt-6 text-3xl font-bold tracking-tight">Privacy and analytics</h1>
      <p className="mt-3">We use PostHog to see what works and where people get stuck. Your browser’s “Do Not Track” setting is respected.</p>

      <h2 className="mt-8 font-semibold">Your Gmail</h2>
      <p className="mt-2">
        If you connect Gmail, Vouch asks only for permission to send email as you. It sends the referral emails and follow-ups
        you approve, with your resume if you choose. It cannot read, search or delete your mail. The access key is stored
        encrypted, and Disconnect removes it and revokes access at Google.
      </p>
      <p className="mt-2">
        Vouch’s use of information received from Google APIs adheres to the{" "}
        <a className="underline underline-offset-4" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements.
      </p>

      <h2 className="mt-8 font-semibold">What we store</h2>
      <p className="mt-2">
        Your email address, profile, resume, settings, the jobs you run, the people found for them (name, role, work email and
        public profile link) and the emails drafted or sent. Only you can see your own records.
      </p>

      <h2 className="mt-8 font-semibold">Who processes it</h2>
      <p className="mt-2">
        Supabase (database and sign-in) and Vercel (hosting) hold the data. To find people, a search service receives the
        company, role and place. To check an address, Hunter receives the person’s name and the company’s domain. Google sends
        your approved emails. PostHog receives the analytics below. If AI writing is switched on and you choose it, the draft email and the
        recipient’s role are sent to an AI provider to be reworded. We don’t sell data or use it for advertising.
      </p>

      <h2 className="mt-8 font-semibold">Deleting your data</h2>
      <p className="mt-2">
        Delete your account in Profile to remove your profile, resume, runs and emails. Addresses that asked not to be
        contacted stay on a block list so they are never emailed again.
      </p>
      {publicEnv.supportEmail.endsWith("@example.com") ? null : (
        <p className="mt-2">
          Contact:{" "}
          <a className="underline underline-offset-4" href={`mailto:${publicEnv.supportEmail}`}>
            {publicEnv.supportEmail}
          </a>
        </p>
      )}

      <h2 className="mt-8 font-semibold">What analytics collects</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {COLLECTED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2 className="mt-8 font-semibold">What we never send to analytics</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {NEVER.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2 className="mt-8 font-semibold">Your choice</h2>
      <p className="mt-2">Until you accept, nothing is saved on your device and no screens are recorded.</p>
      <div className="mt-3 rounded-xl border bg-card p-4">
        <AnalyticsChoice />
      </div>
    </main>
  );
}

import type { Metadata } from "next";

import { AnalyticsChoice } from "@/components/analytics/consent";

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

      <h2 className="mt-8 font-semibold">What we collect</h2>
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

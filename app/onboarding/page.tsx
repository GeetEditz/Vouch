import type { Metadata } from "next";

import { Wordmark } from "@/components/app/wordmark";
import { requireUser } from "@/lib/session";

import { SkipButton } from "./skip-button";

export const metadata: Metadata = { title: "Set up" };

const STEPS = [
  "Upload your resume",
  "Check your job preferences",
  "Add talent details",
  "Connect Gmail",
  "Review your templates",
  "Choose Autopilot or pick jobs yourself",
];

export default async function OnboardingPage() {
  await requireUser();

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-12">
      <Wordmark className="text-2xl" />
      <div className="w-full max-w-md rounded-xl border bg-card p-6">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome to Vouch</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Guided setup isn’t built yet. These are the steps it will cover.
        </p>
        <ol className="my-6 divide-y rounded-lg border">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="num text-muted-foreground" aria-hidden>
                {index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <SkipButton />
      </div>
    </main>
  );
}

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Wordmark } from "@/components/app/wordmark";
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    title: "Add your resume",
    body: "Vouch reads your skills and experience and finds roles that fit them.",
  },
  {
    title: "It finds your way in",
    body: "For each role, it looks up people at the company and verifies their work email.",
  },
  {
    title: "Referral requests go out",
    body: "Sent from your own Gmail, followed up politely, and stopped as soon as anyone replies.",
  },
];

export default function LandingPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[1200px] flex-col px-4 sm:px-8">
      <header className="flex h-14 items-center justify-between">
        <Wordmark />
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">Sign in</Link>
        </Button>
      </header>

      <main className="flex flex-1 flex-col justify-center py-16">
        <h1 className="max-w-4xl text-[clamp(3rem,9vw,6.5rem)] leading-[0.98] font-bold tracking-[-0.045em]">
          Get referred, not ignored.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed">
          Vouch asks people inside the company to refer you, from your own Gmail.
        </p>
        <div className="mt-8">
          <Button asChild size="lg">
            <Link href="/login">
              Get started
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>

        <section aria-labelledby="how" className="mt-24">
          <h2 id="how" className="text-sm font-medium">
            How it works
          </h2>
          <ol className="mt-3 grid overflow-hidden rounded-xl border bg-card md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="border-b p-6 last:border-b-0 md:border-r md:border-b-0 md:last:border-r-0">
                <span className="num text-sm text-muted-foreground" aria-hidden>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-6 font-semibold tracking-tight">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t py-6 text-sm text-muted-foreground">
        <span translate="no">Vouch</span>
        <span>Emails are sent only to verified addresses, and anyone can reply “stop”.</span>
      </footer>
    </div>
  );
}

import type { Metadata } from "next";

import { publicEnv } from "@/lib/env";

export const metadata: Metadata = {
  title: "VouchBot",
  description: "What Vouch's job crawler reads, and how to stop it.",
};

/** The page the crawler's User-Agent points to. Kept free of app code, like the landing page. */
export default function BotPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">VouchBot</h1>
      <p>
        VouchBot collects public job openings so people using Vouch can find roles that match them. It identifies itself
        as <code className="num">VouchBot/1.0</code> with a link to this page.
      </p>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">What it reads</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Public, unauthenticated job board APIs.</li>
          <li>Public careers and job pages, including their structured job data.</li>
          <li>A single page you or another user pasted into Vouch.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">How it behaves</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>It follows robots.txt for web pages.</li>
          <li>It sends no more than two requests a second to a site, and slows down when asked to.</li>
          <li>It does not log in, solve captchas, use proxies or pretend to be a browser.</li>
          <li>If a site refuses it, it stops.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Stopping it</h2>
        <p>To block web page requests, add this to your robots.txt:</p>
        <pre className="num rounded-lg border p-3 text-sm">{"User-agent: VouchBot\nDisallow: /"}</pre>
        {publicEnv.supportEmail.endsWith("@example.com") ? null : (
          <p>
            To have a job board or company removed, including from API requests, email{" "}
            <a className="underline underline-offset-4" href={`mailto:${publicEnv.supportEmail}`}>
              {publicEnv.supportEmail}
            </a>
            .
          </p>
        )}
      </section>
    </main>
  );
}

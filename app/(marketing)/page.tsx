/* Black and white, with the type doing the work. Colours are fixed, whatever the theme. */
import Image from "next/image";

import { BendPage } from "@/components/marketing/bend-page";
import { TextHover } from "@/components/marketing/text-hover";
import { TextStream } from "@/components/block/text-stream";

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
    title: "You approve every email",
    body: "Read each draft first. Approved emails go from your own Gmail; replies come to your inbox.",
  },
];

const SAFEGUARDS = [
  { title: "Only verified emails", body: "Vouch writes only to work addresses it has checked. A guess is never sent." },
  { title: "You approve every email", body: "Read each draft, edit it, then press Approve. Nothing goes out before that." },
  { title: "From your own Gmail", body: "Emails come from your address, and replies land in your inbox." },
  { title: "Never the same person twice", body: "Once someone has been emailed, Vouch will not write to them again." },
  { title: "Only the facts you gave it", body: "Drafts use what is in your profile. Vouch does not invent experience." },
  { title: "Yours to delete", body: "Delete your account and your resume any time, from your profile." },
];

const QUESTIONS = [
  {
    q: "Does Vouch email people without asking me?",
    a: "No. Every email waits for your approval. You can read it, edit it or cancel it first.",
  },
  {
    q: "Where does it send from?",
    a: "From your own Gmail. You connect the account, and replies come to that inbox.",
  },
  {
    q: "How does it find the right people?",
    a: "It looks for people at the company, such as engineers, managers and recruiters, and checks their work email. It only uses addresses it could verify.",
  },
  {
    q: "What if it can’t find anyone?",
    a: "Small companies often have few public profiles or emails. Vouch tells you how many people it checked and what was missing, and uses no email it couldn’t verify.",
  },
  {
    q: "Can I stop it?",
    a: "Yes. Pause the agent from the header at any time, and nothing new runs or sends.",
  },
  {
    q: "What does it cost?",
    a: "You start with a free trial. Paid plans will be announced before anything is charged.",
  },
];

const REEL = ["reads your resume", "finds the role", "finds people there", "checks work emails", "writes the note"];

const BUTTON =
  "inline-flex items-center justify-center rounded-full font-semibold tracking-tight transition-colors focus-visible:outline-current";

/** "Get started" turns into "Vouch for me" on hover or keyboard focus. CSS only. */
function SwapLabel() {
  const shared = "col-start-1 row-start-1 transition duration-300 ease-out";
  return (
    <span className="grid overflow-hidden">
      <span className={`${shared} group-hover:-translate-y-full group-hover:opacity-0 group-focus-visible:-translate-y-full group-focus-visible:opacity-0`}>
        Get started
      </span>
      {/* Hidden from screen readers, so the button keeps one name. */}
      <span aria-hidden className={`${shared} translate-y-full opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100`}>
        Vouch for me
      </span>
    </span>
  );
}

export default function LandingPage() {
  return (
    <BendPage>
      <div className="landing overflow-x-clip bg-black text-white">
        <div className="flex min-h-[92dvh] flex-col">
          <header className="flex items-center justify-between px-4 py-5 sm:px-10">
            <span className="text-2xl font-black tracking-[-0.05em]" translate="no">
              Vouch
            </span>
            {/* Plain links: public pages must not import next/link. */}
            <a href="/login" className={`${BUTTON} h-10 border border-white/40 px-5 text-sm hover:bg-white hover:text-black`}>
              Sign in
            </a>
          </header>

          <main className="flex flex-1 flex-col items-center justify-center px-4 pt-2 pb-12 text-center sm:px-10">
            <p className="hero-rise mb-8 inline-flex items-center gap-2 rounded-full border border-white/25 px-4 py-1.5 text-sm font-medium" style={{ animationDelay: "0ms" }}>
              <span aria-hidden className="size-2 rounded-full bg-white" />
              Fresh jobs, real people, your own Gmail
            </p>
            <h1 className="text-[clamp(3.25rem,10.5vw,10.5rem)] leading-[0.9] font-black tracking-[-0.06em] [word-spacing:0.05em]">
              <span className="block">
                {["Get", "referred,"].map((word, i) => (
                  <span key={word} className="hero-rise inline-block mr-[0.2em] last:mr-0" style={{ animationDelay: `${120 + i * 110}ms` }}>
                    {word}
                  </span>
                ))}
              </span>
              <span className="mt-[0.1em] block">
                {["not", "ignored."].map((word, i) => (
                  <span key={word} className="hero-rise inline-block mr-[0.2em] last:mr-0" style={{ animationDelay: `${420 + i * 110}ms` }}>
                    {word}
                  </span>
                ))}
              </span>
            </h1>
            <p className="hero-rise mt-10 max-w-2xl text-xl leading-snug font-medium tracking-tight sm:text-2xl" style={{ animationDelay: "700ms" }}>
              Cold applications get ignored. Vouch finds people inside the company, checks their work email and drafts your referral request. You approve it, and it sends from your own Gmail.
            </p>
            <div className="hero-rise mt-9 flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: "850ms" }}>
              <a href="/login" className={`group ${BUTTON} h-14 bg-white px-8 text-lg text-black hover:bg-neutral-300`}>
                <SwapLabel />
              </a>
              <a href="#how" className={`${BUTTON} h-14 border border-white/40 px-8 text-lg hover:bg-white hover:text-black`}>
                See how it works
              </a>
            </div>
            <ul className="hero-rise mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-neutral-300" style={{ animationDelay: "980ms" }}>
              {["Verified emails only", "You approve every email", "Free to start"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span aria-hidden>✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </main>
        </div>

        <section aria-label="Inside Vouch" className="px-4 pt-4 pb-24 sm:px-10 sm:pb-32">
          <div className="mx-auto max-w-[1300px] [perspective:2000px]">
            <div className="overflow-hidden rounded-2xl border border-white/25 bg-white shadow-[0_50px_140px_-30px_rgba(255,255,255,0.22)] transition-transform duration-700 ease-out [transform:rotateX(7deg)_scale(0.98)] hover:[transform:rotateX(0deg)_scale(1)] motion-reduce:transition-none motion-reduce:[transform:none]">
              <Image src="/landing/dashboard.webp" alt="The Vouch Today page: the agent’s log, drafts waiting for approval, and the best new job matches." width={2000} height={1250} priority className="h-auto w-full" />
            </div>
          </div>
        </section>

        <section aria-labelledby="letter" className="bg-white px-4 py-20 text-black sm:px-10 sm:py-28">
          <div className="mx-auto grid max-w-[1400px] items-center gap-14 lg:grid-cols-[1fr_1.1fr]">
            <h2 id="letter" className="text-[clamp(2.25rem,4.8vw,4.5rem)] leading-[0.98] font-black tracking-[-0.05em] [word-spacing:0.06em]">
              A short note to someone who works there.
            </h2>
            <figure className="lg:rotate-2">
              <div className="rounded-sm border-2 border-black bg-white p-6 text-lg leading-relaxed shadow-[12px_12px_0_0_#000] sm:p-10 sm:text-xl">
                <p className="border-b border-neutral-300 pb-4 font-semibold tracking-tight">
                  Referral request: Frontend Engineer at Northwind Labs
                </p>
                <p className="mt-6">Hi Priya,</p>
                <p className="mt-4">
                  I’m Asha Rao, a recent B.Tech graduate. I’m applying for Frontend Engineer at Northwind Labs and was hoping you
                  might refer me.
                </p>
                <p className="mt-4">
                  Thanks,
                  <br />
                  Asha Rao
                </p>
              </div>
              <figcaption className="mt-8 text-sm text-neutral-600">
                An example with made-up names. Yours is built from your own profile, with your resume attached.
              </figcaption>
            </figure>
          </div>
        </section>

        <section aria-labelledby="how" className="bg-white px-4 pb-20 text-black sm:px-10 sm:pb-28">
          <h2 id="how" className="mx-auto max-w-[1400px] pb-6 text-xl font-semibold tracking-tight">
            How it works
          </h2>
          <ol className="mx-auto max-w-[1400px] border-t-4 border-black">
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className="grid gap-x-10 gap-y-4 border-b-2 border-black py-8 md:grid-cols-[7rem_1.3fr_1fr] md:items-baseline md:py-10"
              >
                <span aria-hidden className="text-6xl leading-none font-black tracking-[-0.06em] md:text-7xl">
                  {index + 1}
                </span>
                <h3 className="text-[clamp(1.75rem,3.4vw,3rem)] leading-[1.02] font-black tracking-[-0.05em]">{step.title}</h3>
                <p className="max-w-md text-lg leading-relaxed sm:text-xl">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="see" className="px-4 py-20 sm:px-10 sm:py-28">
          <div className="mx-auto max-w-[1300px] space-y-24 sm:space-y-32">
            <h2 id="see" className="text-[clamp(2.25rem,5vw,5rem)] leading-[0.98] font-black tracking-[-0.05em]">
              See it work.
            </h2>
            <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.4fr]">
              <div>
                <p className="text-xl font-semibold tracking-tight">1. Pick a job</p>
                <h3 className="mt-3 text-[clamp(1.75rem,3.4vw,3rem)] leading-[1.02] font-black tracking-[-0.05em]">Fresh jobs, matched to you.</h3>
                <p className="mt-4 max-w-md text-lg leading-relaxed text-neutral-300">
                  Jobs are pulled from company career pages and ranked against your resume. The newest come first, with a match score for each.
                </p>
              </div>
              <div className="overflow-hidden rounded-xl border border-white/25 bg-white">
                <Image src="/landing/jobs.webp" alt="The Jobs page: roles with a match percentage, location, experience range and a Run agent button." width={2000} height={1250} className="h-auto w-full" />
              </div>
            </div>
            <div className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
              <div className="overflow-hidden rounded-xl border border-white/25 bg-white lg:order-1">
                <Image src="/landing/activity.webp" alt="The Activity page: every run with its company, role, status and approval." width={2000} height={1250} className="h-auto w-full" />
              </div>
              <div className="lg:order-2">
                <p className="text-xl font-semibold tracking-tight">2. Approve and follow up</p>
                <h3 className="mt-3 text-[clamp(1.75rem,3.4vw,3rem)] leading-[1.02] font-black tracking-[-0.05em]">Every request, in one place.</h3>
                <p className="mt-4 max-w-md text-lg leading-relaxed text-neutral-300">
                  Read each draft, approve it, and watch replies and follow-ups from one list.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="control" className="bg-white px-4 py-20 text-black sm:px-10 sm:py-28">
          <div className="mx-auto max-w-[1400px]">
            <h2 id="control" className="text-[clamp(2.25rem,5vw,5rem)] leading-[0.98] font-black tracking-[-0.05em]">
              You stay in control.
            </h2>
            <ul className="mt-12 grid border-t-4 border-black sm:grid-cols-2 lg:grid-cols-3">
              {SAFEGUARDS.map((item) => (
                <li key={item.title} className="border-b-2 border-black py-8 sm:pr-8">
                  <h3 className="text-2xl font-black tracking-[-0.04em]">{item.title}</h3>
                  <p className="mt-3 max-w-sm text-lg leading-relaxed">{item.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-label="What Vouch does" className="px-4">
          <TextStream items={REEL} prefix="Vouch" height="85vh" rows={3.6} fontSize="clamp(2rem, 9.5vw, 9.5rem)" fontWeight={900} className="tracking-[-0.045em] text-white" />
        </section>

        <section aria-labelledby="faq" className="bg-white px-4 pt-6 pb-20 text-black sm:px-10 sm:pb-28">
          <div className="mx-auto max-w-[1000px]">
            <h2 id="faq" className="text-[clamp(2.25rem,5vw,4.5rem)] leading-[0.98] font-black tracking-[-0.05em]">
              Questions.
            </h2>
            <div className="mt-10 border-t-4 border-black">
              {QUESTIONS.map((item) => (
                <details key={item.q} className="group border-b-2 border-black py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-xl font-bold tracking-tight [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <span aria-hidden className="text-3xl leading-none transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 max-w-2xl text-lg leading-relaxed">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section aria-label="Get started" className="bg-white px-4 py-20 text-black sm:px-10 sm:py-28">
          <a
            href="/login"
            className="group mx-auto block max-w-[1400px] rounded-3xl border-4 border-black py-10 text-center text-[clamp(2.5rem,7vw,6rem)] leading-none font-black tracking-[-0.06em] transition-colors hover:bg-black hover:text-white focus-visible:outline-current sm:py-14"
          >
            <SwapLabel />
          </a>
        </section>

        <div className="flex justify-center px-4 py-10">
          <TextHover text="VOUCH" />
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-6 text-sm text-neutral-400 sm:px-10">
          <span translate="no">Vouch</span>
          <span>Only verified addresses are emailed, and you approve every email.</span>
          <a href="/privacy" className="underline underline-offset-4 hover:text-white">Privacy</a>
          <a href="/terms" className="underline underline-offset-4 hover:text-white">Terms</a>
        </footer>
      </div>
    </BendPage>
  );
}

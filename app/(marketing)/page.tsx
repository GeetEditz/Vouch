/* Black and white, with the type doing the work. Colours are fixed, whatever the theme. */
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
        <div className="flex min-h-dvh flex-col">
          <header className="flex items-center justify-between px-4 py-5 sm:px-10">
            <span className="text-2xl font-black tracking-[-0.05em]" translate="no">
              Vouch
            </span>
            {/* Plain links: public pages must not import next/link. */}
            <a href="/login" className={`${BUTTON} h-10 border border-white/40 px-5 text-sm hover:bg-white hover:text-black`}>
              Sign in
            </a>
          </header>

          <main className="flex flex-1 flex-col items-center justify-center px-4 pt-4 pb-16 text-center sm:px-10">
            <h1 className="text-[clamp(3.25rem,10.5vw,10.5rem)] leading-[0.9] font-black tracking-[-0.06em] [word-spacing:0.05em]">
              <span className="block">Get referred,</span>
              <span className="mt-[0.1em] block">not ignored.</span>
            </h1>
            <p className="mt-10 max-w-xl text-xl leading-snug font-medium tracking-tight sm:text-2xl">
              Vouch finds people inside the company and drafts your referral request, to send from your own Gmail.
            </p>
            <a href="/login" className={`group ${BUTTON} mt-8 h-14 bg-white px-8 text-lg text-black hover:bg-neutral-300`}>
              <SwapLabel />
            </a>
          </main>
        </div>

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
                <p className="mt-6 text-base text-neutral-600">If you’d rather not receive messages like this, just reply “stop”.</p>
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

        <section aria-label="What Vouch does" className="px-4">
          <TextStream items={REEL} prefix="Vouch" height="85vh" rows={3.6} fontSize="clamp(2rem, 9.5vw, 9.5rem)" fontWeight={900} className="tracking-[-0.045em] text-white" />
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
          <span>Only verified addresses are emailed, and every email says how to opt out.</span>
          <a href="/privacy" className="underline underline-offset-4 hover:text-white">Privacy</a>
          <a href="/terms" className="underline underline-offset-4 hover:text-white">Terms</a>
        </footer>
      </div>
    </BendPage>
  );
}

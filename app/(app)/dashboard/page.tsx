import { formatInTimeZone } from "date-fns-tz";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AnimatedNumber } from "@/components/ui/animated-number";
import { getProfile, getShellData } from "@/lib/data/shell";
import { getTodayData, type TodayData } from "@/lib/data/today";
import { greeting } from "@/lib/dates";
import { learningUntil } from "@/lib/learning";

import { AgentLog } from "./agent-log";
import { CommandLine } from "./command-line";
import { MatchRows } from "./match-rows";
import { TodoList } from "./todo-list";

export const metadata: Metadata = { title: "Today" };

/** One sentence that answers "what is the agent doing?". */
function statusLine(
  autopilot: { mode: string; paused: boolean },
  nextSendAt: string | null,
  timezone: string,
) {
  if (autopilot.paused) return "Paused. Nothing new will run or send.";
  const mode = autopilot.mode === "autopilot" ? "Autopilot is on." : "You pick the jobs.";
  if (!nextSendAt) return `${mode} No emails are scheduled.`;
  const when = formatInTimeZone(
    nextSendAt,
    timezone,
    formatInTimeZone(nextSendAt, timezone, "yyyy-MM-dd") ===
      formatInTimeZone(new Date(), timezone, "yyyy-MM-dd")
      ? "'at' HH:mm"
      : "'on' EEE 'at' HH:mm",
  );
  return `${mode} Next email ${when}.`;
}

function NeedsYou({ data }: { data: TodayData }) {
  const items = [
    ...data.needsReply.map((action) => ({
      key: action.id,
      href: "/activity?tab=needs-you",
      title: "Reply waiting for you",
      detail: action.inbound_messages?.snippet ?? action.inbound_messages?.from_email ?? "",
    })),
    ...(data.draftCount
      ? [
          {
            key: "drafts",
            href: "/activity?tab=drafts",
            title: `${data.draftCount} ${data.draftCount === 1 ? "draft" : "drafts"} to approve`,
            detail: "Nothing is sent until you approve it.",
          },
        ]
      : []),
  ];
  if (!items.length) return null;

  return (
    <section aria-labelledby="needs-you">
      <h2 id="needs-you" className="mb-2 text-sm font-semibold">
        Needs you <span className="num">({items.length})</span>
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl border border-primary bg-card">
        {items.map((item) => (
          <li key={item.key}>
            <Link href={item.href} className="flex items-center gap-3 px-4 py-3 hover:bg-muted">
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium">{item.title}</span>
                <span className="block truncate text-muted-foreground">{item.detail}</span>
              </span>
              <ArrowRight className="size-4 shrink-0" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function TodayPage() {
  const [profile, shell, data] = await Promise.all([getProfile(), getShellData(), getTodayData()]);
  const firstName = profile.full_name.split(" ")[0];
  const learning = learningUntil(data.gmailConnectedAt);
  const hello = greeting(new Date(), profile.timezone);
  const totals = [
    ["Jobs run", data.totals.runs],
    ["Emails sent", data.totals.sent],
    ["In queue", data.totals.queued],
    ["Positive replies", data.totals.positive],
  ] as const;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          {firstName ? `${hello}, ${firstName}` : hello}
        </h1>
        <p className="mt-1">{statusLine(shell.autopilot, data.nextSendAt, profile.timezone)}</p>
        {learning ? (
          <p role="status" className="mt-3 rounded-lg border bg-card px-4 py-2 text-sm">
            Learning period: auto-replies need your approval until {formatInTimeZone(learning, profile.timezone, "d MMM")}.
          </p>
        ) : null}
      </div>

      <CommandLine />

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="log" className="order-2 min-w-0 lg:order-1">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 id="log" className="text-sm font-semibold">
              Agent log
            </h2>
            <Link href="/activity" className="text-sm underline underline-offset-4">
              All activity
            </Link>
          </div>
          <AgentLog events={data.events} timezone={profile.timezone} />
        </section>

        <div className="order-1 min-w-0 space-y-8 lg:order-2">
          <NeedsYou data={data} />

          <TodoList todos={data.todos} />

          <section aria-labelledby="totals">
            <h2 id="totals" className="mb-2 text-sm font-semibold">
              So far
            </h2>
            <dl className="border-t">
              {totals.map(([label, value]) => (
                <div key={label} className="flex items-baseline gap-2 border-b py-2 text-sm">
                  <dt>{label}</dt>
                  <dd className="ml-auto text-base font-medium">
                    <AnimatedNumber value={value} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="matches">
            <div className="mb-2 flex items-baseline justify-between gap-4">
              <h2 id="matches" className="text-sm font-semibold">
                Best new matches
              </h2>
              <Link href="/jobs" className="text-sm underline underline-offset-4">
                All jobs
              </Link>
            </div>
            <MatchRows matches={data.matches} />
          </section>
        </div>
      </div>
    </>
  );
}

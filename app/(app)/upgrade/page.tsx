import { Check, Minus } from "lucide-react";
import type { Metadata } from "next";

import { TrackView } from "@/components/analytics/track";
import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getProfile } from "@/lib/data/shell";
import { PLAN_IDS, PLANS, resolvePlan, type Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Upgrade" };

function features(plan: Plan): [included: boolean, label: React.ReactNode][] {
  return [
    [true, <><span className="num">{plan.runsPerDay}</span> referral runs a day</>],
    [true, <><span className="num">{plan.maxFollowups}</span> follow-up{plan.maxFollowups > 1 ? "s" : ""} per contact</>],
    [true, <>Up to <span className="num">{plan.dailyEmailCap}</span> emails a day</>],
    [plan.autopilot, "Autopilot"],
    [plan.aiActionsPerDay > 0, "AI-assisted emails (planned)"],
  ];
}

export default async function UpgradePage() {
  const profile = await getProfile();
  const { plan: current, expired } = resolvePlan(profile.plan, profile.plan_expires_at);

  return (
    <>
      <PageHeader title="Upgrade" description="Paid plans aren’t on sale yet." />
      <TrackView event="upgrade_viewed" properties={{}} />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PLAN_IDS.map((id) => {
          const plan = PLANS[id];
          const mine = id === current.id;
          return (
            <li key={id} className={cn("flex flex-col rounded-xl border bg-card p-5", mine && "border-primary")}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{plan.name}</h2>
                {mine ? (
                  <Badge variant={expired ? "destructive" : "default"}>
                    {expired ? "Expired" : "Your plan"}
                  </Badge>
                ) : null}
              </div>
              <ul className="my-4 flex-1 space-y-2 text-sm">
                {features(plan).map(([included, label], index) => (
                  <li key={index} className={cn("flex gap-2", !included && "text-muted-foreground")}>
                    {included ? (
                      <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                    ) : (
                      <Minus className="mt-0.5 size-4 shrink-0" aria-hidden />
                    )}
                    <span>
                      {included ? null : <span className="sr-only">Not included: </span>}
                      {label}
                    </span>
                  </li>
                ))}
              </ul>
              {id === "trial" ? null : (
                <Button variant="outline" disabled>
                  Coming soon
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

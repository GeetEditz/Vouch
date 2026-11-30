"use client";

import { Briefcase } from "lucide-react";
import { useEffect, useState } from "react";

import { track } from "@/lib/analytics/client";
import type { EventName, EventProps } from "@/lib/analytics/events";

/** Records one event when a screen appears (again only if its properties change). */
export function TrackView<E extends EventName>({ event, properties }: { event: E; properties: EventProps[E] }) {
  const stable = JSON.stringify(properties);
  useEffect(() => track(event, JSON.parse(stable) as EventProps[E]), [event, stable]);
  return null;
}

/** Offered once a run has gone well. */
export function InterviewButton() {
  const [told, setTold] = useState(false);
  return (
    <button
      type="button"
      disabled={told}
      className="inline-flex h-8 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-60"
      onClick={() => {
        track("interview_reported", {});
        setTold(true);
      }}
    >
      <Briefcase className="size-4" aria-hidden />
      {told ? "Congratulations!" : "Got an interview?"}
    </button>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import { followRoute, readConsent, setConsent, type Consent } from "@/lib/analytics/client";
import { analyticsEnabled } from "@/lib/analytics/config";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function choose(consent: Exclude<Consent, null>) {
  setConsent(consent);
  listeners.forEach((listener) => listener());
}

/** `undefined` while rendering on the server, so nothing flashes. */
function useConsent(): Consent | undefined {
  return useSyncExternalStore<Consent | undefined>(subscribe, readConsent, () => undefined);
}

/** The first-visit notice. Also keeps admin pages out of recordings. */
export function ConsentNotice() {
  const consent = useConsent();
  const pathname = usePathname();

  useEffect(() => followRoute(pathname), [pathname]);

  if (!analyticsEnabled() || consent !== null) return null;
  return (
    <div role="region" aria-label="Analytics notice" className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border bg-popover p-4 text-sm text-popover-foreground shadow-lg">
      <p className="min-w-0 flex-1">
        We use privacy-friendly analytics to improve Vouch.{" "}
        <a href="/privacy" className="underline underline-offset-4">
          What we collect
        </a>
      </p>
      <button type="button" onClick={() => choose("declined")} className="h-9 rounded-lg border px-4 font-medium hover:bg-muted">
        Decline
      </button>
      <button type="button" onClick={() => choose("accepted")} className="h-9 rounded-lg bg-primary px-4 font-medium text-primary-foreground">
        Accept
      </button>
    </div>
  );
}

/** The opt-out switch, shown on the privacy page and in Profile. */
export function AnalyticsChoice() {
  const consent = useConsent();
  if (!analyticsEnabled()) return <p className="text-sm text-muted-foreground">Analytics is switched off on this server.</p>;
  const on = consent === "accepted";
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <p className="min-w-0 flex-1">
        {on ? "Analytics is on for this browser." : consent === "declined" ? "Analytics is off for this browser." : "Only anonymous, unsaved analytics so far."}
      </p>
      <button type="button" onClick={() => choose(on ? "declined" : "accepted")} className="h-9 rounded-lg border px-4 font-medium hover:bg-muted">
        {on ? "Turn off" : "Turn on"}
      </button>
    </div>
  );
}

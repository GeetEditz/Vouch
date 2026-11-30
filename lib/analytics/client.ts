/**
 * Browser analytics. Until the visitor accepts, nothing is stored on their device
 * and nothing is recorded. Every call is wrapped: analytics can't break a page.
 */
import posthog from "posthog-js";

import { analyticsConfig, analyticsEnabled, uiHost } from "./config";
import type { EventName, EventProps, PersonProps } from "./events";
import { sanitize } from "./sanitize";

export const CONSENT_KEY = "vouch-analytics-consent";
export type Consent = "accepted" | "declined" | null;

let started = false;

const safely = (work: () => void) => {
  try {
    work();
  } catch {
    // Analytics never interrupts the page.
  }
};

export function readConsent(): Consent {
  try {
    const stored = window.localStorage.getItem(CONSENT_KEY);
    return stored === "accepted" || stored === "declined" ? stored : null;
  } catch {
    return null;
  }
}

const blockedPath = () => window.location.pathname.startsWith("/admin");

export function initAnalytics(): void {
  if (started || typeof window === "undefined" || !analyticsEnabled()) return;
  safely(() => {
    const consent = readConsent();
    posthog.init(analyticsConfig.key, {
      api_host: "/ingest",
      ui_host: uiHost(analyticsConfig.host),
      defaults: "2026-08-30",
      respect_dnt: true,
      person_profiles: "identified_only",
      persistence: consent === "accepted" ? "localStorage+cookie" : "memory",
      opt_out_capturing_by_default: consent === "declined",
      capture_pageview: "history_change",
      capture_pageleave: true,
      capture_exceptions: true,
      debug: process.env.NODE_ENV === "development",
      // Clicks are recorded, never the words on what was clicked.
      autocapture: true,
      mask_all_text: true,
      mask_all_element_attributes: true,
      disable_session_recording: consent !== "accepted" || blockedPath(),
      session_recording: { maskAllInputs: true, maskTextSelector: "*", recordBody: false, recordHeaders: false },
      before_send: (event) => {
        // Recordings are masked by session_recording below; rewriting their data would corrupt them.
        if (!event || event.event === "$snapshot") return event;
        return { ...event, properties: { ...sanitize(event.properties ?? {}), environment: analyticsConfig.environment, app_version: analyticsConfig.appVersion } };
      },
    });
    started = true;
  });
}

export function track<E extends EventName>(event: E, properties: EventProps[E]): void {
  if (started) safely(() => posthog.capture(event, properties));
}

export function identifyUser(userId: string, person: Partial<PersonProps>): void {
  if (!started) return;
  safely(() => {
    posthog.identify(userId, sanitize(person));
    // Sent with every event, so charts can split by plan.
    if (person.plan) posthog.register({ plan: person.plan });
  });
}

export function resetUser(): void {
  if (started) safely(() => posthog.reset());
}

export function setConsent(consent: Exclude<Consent, null>): void {
  safely(() => window.localStorage.setItem(CONSENT_KEY, consent));
  if (!started) return;
  safely(() => {
    if (consent === "accepted") {
      posthog.set_config({ persistence: "localStorage+cookie", disable_session_recording: blockedPath() });
      posthog.opt_in_capturing();
      if (!blockedPath()) posthog.startSessionRecording();
    } else {
      posthog.stopSessionRecording();
      posthog.opt_out_capturing();
    }
  });
}

/** Admin pages are never recorded. */
export function followRoute(pathname: string): void {
  if (!started) return;
  safely(() => {
    if (pathname.startsWith("/admin")) posthog.stopSessionRecording();
    else if (readConsent() === "accepted") posthog.startSessionRecording();
  });
}

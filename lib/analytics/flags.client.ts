"use client";

import posthog from "posthog-js";
import { useSyncExternalStore } from "react";

import type { Flag } from "./flags";

const subscribe = (changed: () => void) => {
  try {
    return posthog.onFeatureFlags(changed) ?? (() => {});
  } catch {
    return () => {};
  }
};

/** Off until PostHog answers, and off if it never does. */
export function useFlag(flag: Flag): boolean {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return posthog.isFeatureEnabled(flag) === true;
      } catch {
        return false;
      }
    },
    () => false,
  );
}

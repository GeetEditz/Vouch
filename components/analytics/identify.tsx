"use client";

import { useEffect } from "react";

import { identifyUser } from "@/lib/analytics/client";
import type { PersonProps } from "@/lib/analytics/events";

/** Ties this browser to the account id (never the email) while signed in. */
export function Identify({ userId, person }: { userId: string; person: Partial<PersonProps> }) {
  const stable = JSON.stringify(person);
  useEffect(() => identifyUser(userId, JSON.parse(stable) as Partial<PersonProps>), [userId, stable]);
  return null;
}

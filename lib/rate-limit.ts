import "server-only";

import { createHash } from "node:crypto";

import { logError } from "@/lib/log";
import { requireUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

export const RATE_LIMITS = {
  write: { max: 60, windowSeconds: 60 },
  upload: { max: 5, windowSeconds: 60 },
  // Each one calls another company's server.
  verify: { max: 10, windowSeconds: 60 },
  extract: { max: 10, windowSeconds: 60 },
  // Real mail, even if only to oneself.
  testEmail: { max: 3, windowSeconds: 600 },
  // Each check of an address costs a credit.
  knownContact: { max: 10, windowSeconds: 86_400 },
  loginEmail: { max: 3, windowSeconds: 600 },
  loginAddress: { max: 10, windowSeconds: 600 },
} as const;

export type RateLimit = keyof typeof RATE_LIMITS;

export const TOO_MANY = { ok: false, error: "Too many attempts. Wait a minute and try again." } as const;

/** Counts one attempt. Fails closed: if we can't count, we don't allow. */
export async function withinLimit(limit: RateLimit, subject: string): Promise<boolean> {
  const { max, windowSeconds } = RATE_LIMITS[limit];
  // Hashed so addresses and IPs aren't stored.
  const hashed = createHash("sha256").update(subject).digest("hex").slice(0, 32);
  const { data, error } = await createAdminClient().rpc("hit_rate_limit", {
    bucket: `${limit}:${hashed}`,
    max_hits: max,
    window_seconds: windowSeconds,
  });
  if (error) logError("rate_limit_failed", { code: error.code, limit });
  return data === true;
}

/** The signed-in user, if they haven't exceeded the limit. For Server Actions that change data. */
export async function authorise(limit: RateLimit = "write") {
  const user = await requireUser();
  if (!(await withinLimit(limit, user.id))) return TOO_MANY;
  return { ok: true, user } as const;
}

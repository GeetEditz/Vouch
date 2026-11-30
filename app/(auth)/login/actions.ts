"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import { logError } from "@/lib/log";
import { TOO_MANY, withinLimit } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import { safeNext } from "@/lib/routing";
import { createClient } from "@/lib/supabase/server";

const emailInput = z.object({
  email: z.email("Enter a valid email address").max(254),
  next: z.string().max(500).optional(),
});

/** Best available caller address; Vercel sets x-forwarded-for. */
async function callerAddress() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** The email link carries only a token, so the destination waits in a cookie. */
async function rememberNext(next: string | undefined) {
  (await cookies()).set("vouch_next", safeNext(next), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60,
    path: "/",
  });
}

export async function sendMagicLink(input: z.input<typeof emailInput>): Promise<ActionResult> {
  const parsed = emailInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a valid email address." };

  const allowed =
    (await withinLimit("loginAddress", await callerAddress())) &&
    (await withinLimit("loginEmail", parsed.data.email.toLowerCase()));
  if (!allowed) return TOO_MANY;

  await rememberNext(parsed.data.next);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: `${publicEnv.appUrl}/auth/callback` },
  });
  if (error) {
    logError("magic_link_failed", { code: error.code, status: error.status });
    return {
      ok: false,
      error:
        error.status === 429
          ? "Too many attempts. Wait a minute and try again."
          : "We couldn’t send the link. Try again.",
    };
  }
  return { ok: true };
}

export async function signInWithGoogle(next?: string): Promise<ActionResult> {
  if (!serverEnv.googleAuthEnabled) {
    return { ok: false, error: "Google sign-in isn’t set up yet. Use an email link instead." };
  }
  if (!(await withinLimit("loginAddress", await callerAddress()))) return TOO_MANY;
  await rememberNext(typeof next === "string" ? next : undefined);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${publicEnv.appUrl}/auth/callback` },
  });
  if (error || !data.url) return { ok: false, error: "Google sign-in failed. Try again." };
  redirect(data.url);
}

const DEMO_USERS = { trial: "demo@vouch.local", paid: "demo-paid@vouch.local" } as const;

export async function signInAsDemo(which: keyof typeof DEMO_USERS = "trial"): Promise<ActionResult> {
  if (!serverEnv.demoLoginEnabled) return { ok: false, error: "Demo sign-in is off." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: which === "paid" ? DEMO_USERS.paid : DEMO_USERS.trial,
    password: "vouch-demo-password",
  });
  if (error) return { ok: false, error: "Demo user not found. Run `pnpm db:reset` first." };
  redirect("/dashboard");
}

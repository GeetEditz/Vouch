import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { publicEnv } from "@/lib/env";
import { GMAIL_STATE_COOKIE, gmailConfig } from "@/lib/gmail/config";
import { requireUser } from "@/lib/session";
import { consentUrl } from "@/supabase/functions/_shared/gmail/api";

/** Starts connecting the signed-in user's Gmail. */
export async function GET() {
  const user = await requireUser();
  const config = gmailConfig();
  if (!config) {
    return NextResponse.redirect(new URL("/configure?tab=accounts&gmail=unavailable", publicEnv.appUrl));
  }
  // Ties Google's answer to this browser, so nobody can attach their mailbox to your account.
  const state = crypto.randomUUID();
  (await cookies()).set(GMAIL_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: publicEnv.appUrl.startsWith("https://"),
    path: "/api/gmail",
    maxAge: 600,
  });
  return NextResponse.redirect(consentUrl(config, state, user.email));
}

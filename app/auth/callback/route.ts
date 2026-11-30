import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { trackServer } from "@/lib/analytics/server";
import { publicEnv } from "@/lib/env";
import { safeNext } from "@/lib/routing";
import { createClient } from "@/lib/supabase/server";

const OTP_TYPES: readonly string[] = ["email", "magiclink", "signup", "invite", "recovery"];

/** Finishes both Google OAuth (`code`) and email links (`token_hash`). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type");

  const supabase = await createClient();
  let failed = true;
  if (code) {
    failed = Boolean((await supabase.auth.exchangeCodeForSession(code)).error);
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as EmailOtpType,
    });
    failed = Boolean(error);
  }

  const cookieStore = await cookies();
  const next = safeNext(cookieStore.get("vouch_next")?.value);
  cookieStore.delete("vouch_next");

  if (!failed) {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (user) {
      const method = code && user.app_metadata.provider === "google" ? "google" : "magic_link";
      // A first sign-in happens within minutes of the account being created.
      const isNew = Date.now() - Date.parse(user.created_at) < 10 * 60_000;
      trackServer(user.id, isNew ? "signed_up" : "logged_in", { method });
    }
  }

  // Built from the configured URL, not the request's Host header.
  return NextResponse.redirect(new URL(failed ? "/login?error=link" : next, publicEnv.appUrl));
}

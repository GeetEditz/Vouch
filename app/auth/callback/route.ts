import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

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

  // Built from the configured URL, not the request's Host header.
  return NextResponse.redirect(new URL(failed ? "/login?error=link" : next, publicEnv.appUrl));
}

import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { trackServer } from "@/lib/analytics/server";
import { publicEnv } from "@/lib/env";
import { GMAIL_STATE_COOKIE, gmailConfig } from "@/lib/gmail/config";
import { logError } from "@/lib/log";
import { requireUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { exchangeCode } from "@/supabase/functions/_shared/gmail/api";
import { encryptToken } from "@/supabase/functions/_shared/gmail/crypto";

const SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";

export async function GET(request: NextRequest) {
  const user = await requireUser();
  const store = await cookies();
  const expected = store.get(GMAIL_STATE_COOKIE)?.value;
  store.delete({ name: GMAIL_STATE_COOKIE, path: "/api/gmail" });
  const back = (result: string) => NextResponse.redirect(new URL(`/configure?tab=accounts&gmail=${result}`, publicEnv.appUrl));

  const params = request.nextUrl.searchParams;
  const config = gmailConfig();
  const code = params.get("code");
  if (!config) return back("unavailable");
  if (!code || !expected || params.get("state") !== expected) return back("failed");

  try {
    const granted = await exchangeCode(config, code);
    // Without sending permission there is nothing to connect.
    if (!granted.refreshToken || !granted.email || !granted.scopes.includes(SEND_SCOPE)) return back("permission");

    const admin = createAdminClient();
    const previous = await admin.from("connected_accounts").select("email, connected_at").eq("user_id", user.id).eq("provider", "google").maybeSingle();
    const { error } = await admin.from("connected_accounts").upsert(
      {
        user_id: user.id,
        provider: "google",
        email: granted.email,
        scopes: granted.scopes,
        refresh_token_encrypted: await encryptToken(granted.refreshToken, config.tokenKey, user.id),
        status: "active",
        // The warm-up starts again only for a different mailbox.
        connected_at: previous.data?.email === granted.email ? previous.data.connected_at : new Date().toISOString(),
      },
      { onConflict: "user_id,provider" },
    );
    if (error) {
      logError("gmail_connect", { code: error.code });
      return back("failed");
    }
    trackServer(user.id, "gmail_connected", { scopes: granted.scopes.map((scope) => scope.split("/").pop()!) });
    return back("connected");
  } catch (error) {
    logError("gmail_connect", { reason: error instanceof Error ? error.message : "unknown" });
    return back("failed");
  }
}

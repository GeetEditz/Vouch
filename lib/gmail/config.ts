import "server-only";

import { publicEnv } from "@/lib/env";
import type { OAuthClient } from "@/supabase/functions/_shared/gmail/api";

/** null until Google credentials and the encryption key are all set. */
export function gmailConfig(): (OAuthClient & { tokenKey: string }) | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const tokenKey = process.env.TOKEN_ENCRYPTION_KEY;
  if (!clientId || !clientSecret || !tokenKey) return null;
  return { clientId, clientSecret, tokenKey, redirectUri: `${publicEnv.appUrl}/api/gmail/callback` };
}

export const GMAIL_STATE_COOKIE = "vouch_gmail_state";

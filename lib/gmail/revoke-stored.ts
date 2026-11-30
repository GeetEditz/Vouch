import "server-only";

import { gmailConfig } from "@/lib/gmail/config";
import { logError } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { revoke } from "@/supabase/functions/_shared/gmail/api";
import { decryptToken } from "@/supabase/functions/_shared/gmail/crypto";

/** Tells Google to forget our access. Best effort: the row is deleted either way. */
export async function revokeStoredToken(userId: string): Promise<void> {
  const config = gmailConfig();
  if (!config) return;
  const { data } = await createAdminClient()
    .from("connected_accounts")
    .select("refresh_token_encrypted")
    .eq("user_id", userId)
    .eq("provider", "google")
    .maybeSingle();
  if (!data?.refresh_token_encrypted) return;
  try {
    await revoke(await decryptToken(data.refresh_token_encrypted, config.tokenKey, userId));
  } catch {
    logError("gmail_revoke", { userId });
  }
}

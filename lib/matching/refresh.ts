import "server-only";

import { logError } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeMatches } from "@/supabase/functions/_shared/matching/compute";
import { supabaseMatchStore } from "@/supabase/functions/_shared/matching/supabase-store";

/**
 * Rescores one user's matches after their profile or preferences change.
 * A failure doesn't undo the save; the nightly worker will catch up.
 */
export async function refreshMatches(userId: string): Promise<void> {
  try {
    await computeMatches(userId, supabaseMatchStore(createAdminClient()), new Date());
  } catch (error) {
    logError("refresh_matches", { userId, reason: error instanceof Error ? error.message : "unknown" });
  }
}

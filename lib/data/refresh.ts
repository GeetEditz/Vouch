import { createClient } from "@/lib/supabase/server";

/**
 * Asks for a fresh pull of the job boards. The database lets one through every three
 * hours however many people visit, and the pull runs in the background, so the page
 * never waits on it. Any failure is ignored: the jobs already there are still shown.
 */
export async function refreshJobs() {
  try {
    const supabase = await createClient();
    await supabase.rpc("request_job_refresh");
  } catch {
    // Not worth failing the page for.
  }
}

// Rescores matches for every onboarded user after the night's ingestion.
// deno-lint-ignore-file
import { createClient } from "npm:@supabase/supabase-js@2";

import { computeMatches } from "../_shared/matching/compute.ts";
import { supabaseMatchStore } from "../_shared/matching/supabase-store.ts";

const BUDGET_MS = 100_000;
const PAGE = 50;

Deno.serve(async (request: Request) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || request.headers.get("x-cron-secret") !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const store = supabaseMatchStore(db);
  const startedAt = Date.now();
  const today = new Date(startedAt - 20 * 3_600_000).toISOString();
  let users = 0;
  let failed = 0;

  // Users not yet rescored tonight, so a later call carries on where this one stopped.
  while (Date.now() - startedAt < BUDGET_MS) {
    const { data, error } = await db
      .from("profiles")
      .select("id")
      .eq("onboarded", true)
      .or(`matched_at.is.null,matched_at.lt.${today}`)
      .order("id")
      .limit(PAGE);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    if (!data.length) break;

    for (const { id } of data) {
      if (Date.now() - startedAt >= BUDGET_MS) break;
      try {
        await computeMatches(id, store, new Date());
        users++;
      } catch (cause) {
        failed++;
        console.log(JSON.stringify({ fn: "compute-matches", user: id, error: cause instanceof Error ? cause.message : "unknown" }));
      }
      // Marked even on failure, so one broken profile can't stall the queue.
      await db.from("profiles").update({ matched_at: new Date().toISOString() }).eq("id", id);
    }
  }

  console.log(JSON.stringify({ fn: "compute-matches", event: "done", users, failed }));
  return Response.json({ users, failed });
});

// Works through queued runs. The app processes its own run straight away; this
// picks up anything left over. Nothing here sends mail.
// deno-lint-ignore-file
import { createClient } from "npm:@supabase/supabase-js@2";

import { workerTracker } from "../_shared/analytics.ts";
import { aiConfigFrom } from "../../../lib/ai/email.ts";
import { providersFrom } from "../_shared/providers/index.ts";
import { processRun } from "../_shared/runs/process.ts";
import { supabaseRunStore } from "../_shared/runs/supabase-store.ts";

const BUDGET_MS = 90_000;

Deno.serve(async (request: Request) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || request.headers.get("x-cron-secret") !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const track = workerTracker((name) => Deno.env.get(name));
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const store = { ...supabaseRunStore(db, aiConfigFrom((name) => Deno.env.get(name))), track: (context, event, properties) => track(context.userId, event, properties) };
  const providers = providersFrom((name) => Deno.env.get(name));
  const startedAt = Date.now();
  let processed = 0;

  while (Date.now() - startedAt < BUDGET_MS) {
    const { data, error } = await db.rpc("claim_run");
    if (error) return Response.json({ error: error.message }, { status: 500 });
    const run = (data as any[])?.[0];
    if (!run) break;
    const result = await processRun(run.id, store, providers);
    processed++;
    console.log(JSON.stringify({ fn: "process-run", run: run.id, status: result.status, drafts: result.drafts }));
  }
  return Response.json({ processed });
});

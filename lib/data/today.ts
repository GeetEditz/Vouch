import "server-only";

import { createClient } from "@/lib/supabase/server";

/** Everything on the Today page. RLS scopes every query to the signed-in user. */
export async function getTodayData() {
  const supabase = await createClient();

  const [events, needsReply, drafts, nextSend, runs, sent, queued, positive] =
    await Promise.all([
      supabase
        .from("run_events")
        .select("id, type, message, created_at, runs(jobs(title, companies(name)))")
        .order("created_at", { ascending: false })
        .limit(14),
      supabase
        .from("auto_reply_actions")
        .select("id, inbound_messages(snippet, from_email)")
        .eq("status", "needs_user")
        .limit(3),
      supabase
        .from("outreach")
        .select("id", { count: "exact", head: true })
        .eq("status", "draft"),
      supabase
        .from("outreach")
        .select("scheduled_for")
        .eq("status", "scheduled")
        .order("scheduled_for")
        .limit(1)
        .maybeSingle(),
      supabase.from("runs").select("id", { count: "exact", head: true }),
      supabase
        .from("outreach")
        .select("id", { count: "exact", head: true })
        .eq("status", "sent"),
      supabase
        .from("outreach")
        .select("id", { count: "exact", head: true })
        .eq("status", "scheduled"),
      supabase
        .from("inbound_messages")
        .select("id", { count: "exact", head: true })
        .eq("sentiment", "positive"),
    ]);

  if (events.error) throw new Error("Couldn’t load today’s activity.");

  const [todos, gmail] = await Promise.all([
    supabase.from("todos").select("id, title, link").is("done_at", null).order("created_at").limit(10),
    supabase.from("connected_accounts").select("connected_at").eq("provider", "google").maybeSingle(),
  ]);

  const matches = await supabase
    .from("job_feed")
    .select("job_id, score, title, url, location_text, company_name, verified_at")
    .eq("blocked", false)
    .eq("already_run", false)
    .eq("is_duplicate", false)
    .order("score", { ascending: false })
    .limit(5);

  return {
    events: events.data,
    todos: todos.data ?? [],
    gmailConnectedAt: gmail.data?.connected_at ?? null,
    needsReply: needsReply.data ?? [],
    draftCount: drafts.count ?? 0,
    nextSendAt: nextSend.data?.scheduled_for ?? null,
    totals: {
      runs: runs.count ?? 0,
      sent: sent.count ?? 0,
      queued: queued.count ?? 0,
      positive: positive.count ?? 0,
    },
    matches: matches.data ?? [],
  };
}

export type TodayData = Awaited<ReturnType<typeof getTodayData>>;

import "server-only";

import { fromZonedTime } from "date-fns-tz";

import { searchTerm } from "@/lib/query";
import { RUN_STATUS_LABELS, type RunStatus } from "@/lib/run-status";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export const ACTIVITY_PAGE_SIZE = 20;

export const ACTIVITY_TABS = [
  { key: "all", label: "All activity", column: null },
  { key: "drafts", label: "Drafts", column: "has_draft" },
  { key: "followups", label: "Upcoming follow-ups", column: "has_followup" },
  { key: "responses", label: "Replied", column: "has_response" },
] as const;
export type ActivityTab = (typeof ACTIVITY_TABS)[number]["key"];

export type ActivityFilters = {
  tab: ActivityTab;
  q: string;
  by: "" | "manual" | "auto";
  status: "" | RunStatus;
  from: string;
  to: string;
  page: number;
};

export function parseStatus(value: string): ActivityFilters["status"] {
  return value in RUN_STATUS_LABELS ? (value as RunStatus) : "";
}

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

type ViewRow = Database["public"]["Views"]["activity_runs"]["Row"];
/** View columns are typed nullable; these never are. */
export type ActivityRow = {
  [K in keyof ViewRow]: K extends "outcome" | "error" | "job_url"
    ? ViewRow[K]
    : NonNullable<ViewRow[K]>;
};

export async function getActivity(filters: ActivityFilters, timezone: string) {
  const supabase = await createClient();

  // Follow-ups wait as drafts until approved, so both states count as upcoming.
  const upcoming = await supabase.from("outreach").select("run_id").eq("kind", "followup").in("status", ["draft", "scheduled"]).limit(500);
  const followUpRuns = [...new Set((upcoming.data ?? []).map((row) => row.run_id).filter((run) => run !== null))];

  let query = supabase.from("activity_runs").select("*", { count: "exact" });
  const tab = ACTIVITY_TABS.find((t) => t.key === filters.tab);
  if (tab?.column === "has_followup") query = query.in("id", followUpRuns);
  else if (tab?.column) query = query.eq(tab.column, true);
  const term = searchTerm(filters.q);
  if (term) query = query.or(`company_name.ilike."%${term}%",job_title.ilike."%${term}%"`);
  if (filters.by) query = query.eq("trigger", filters.by);
  if (filters.status) query = query.eq("status", filters.status);
  if (isDate(filters.from)) {
    query = query.gte("last_activity", fromZonedTime(`${filters.from}T00:00:00`, timezone).toISOString());
  }
  if (isDate(filters.to)) {
    query = query.lte("last_activity", fromZonedTime(`${filters.to}T23:59:59.999`, timezone).toISOString());
  }

  const start = (filters.page - 1) * ACTIVITY_PAGE_SIZE;
  const count = (column: "has_draft" | "has_followup" | "has_response" | null) => {
    let q = supabase.from("activity_runs").select("id", { count: "exact", head: true });
    if (column === "has_followup") q = q.in("id", followUpRuns);
    else if (column) q = q.eq(column, true);
    return q;
  };

  const [list, ...counts] = await Promise.all([
    query.order("last_activity", { ascending: false }).range(start, start + ACTIVITY_PAGE_SIZE - 1),
    ...ACTIVITY_TABS.map((t) => count(t.column)),
  ]);
  // A page past the end is an empty page, not a failure.
  if (list.error && list.error.code !== "PGRST103") throw new Error("Couldn’t load activity.");
  const rows = (list.data ?? []) as ActivityRow[];

  const ids = rows.map((r) => r.id);
  const [people, emails] = ids.length
    ? await Promise.all([
        supabase
          .from("run_contacts")
          .select("run_id, rank, contacts(id, full_name, title, email_status)")
          .in("run_id", ids)
          .order("rank"),
        supabase.from("outreach").select("id, run_id, contact_id, kind, status").in("run_id", ids),
      ])
    : [{ data: [] }, { data: [] }];

  const statusFor = new Map(
    (emails.data ?? [])
      .filter((e) => e.kind === "referral")
      .map((e) => [`${e.run_id}:${e.contact_id}`, e.status]),
  );
  const peopleByRun = new Map<string, Person[]>();
  for (const row of people.data ?? []) {
    if (!row.contacts) continue;
    const list = peopleByRun.get(row.run_id) ?? [];
    list.push({ ...row.contacts, message: statusFor.get(`${row.run_id}:${row.contacts.id}`) ?? null });
    peopleByRun.set(row.run_id, list);
  }

  return {
    rows: rows.map((r) => ({
      ...r,
      people: peopleByRun.get(r.id) ?? [],
      draftIds: (emails.data ?? []).filter((e) => e.run_id === r.id && e.status === "draft").map((e) => e.id),
    })),
    total: list.count ?? 0,
    counts: Object.fromEntries(
      ACTIVITY_TABS.map((t, i) => [t.key, counts[i]?.count ?? 0]),
    ) as Record<ActivityTab, number>,
  };
}

export type Person = {
  id: string;
  full_name: string;
  title: string | null;
  email_status: Database["public"]["Enums"]["email_status"];
  message: Database["public"]["Enums"]["outreach_status"] | null;
};

export type ActivityListRow = ActivityRow & { people: Person[]; draftIds: string[] };

/** Everything shown in the side sheet for one run. Null if it isn't yours. */
export async function getRunDetail(runId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(runId)) return null;
  const supabase = await createClient();

  const run = await supabase
    .from("runs")
    .select(
      "id, status, trigger, outcome, error, created_at, jobs(title, url, locations, description, companies(name))",
    )
    .eq("id", runId)
    .maybeSingle();
  if (!run.data) return null;

  const [events, outreach] = await Promise.all([
    supabase
      .from("run_events")
      .select("id, type, message, created_at")
      .eq("run_id", runId)
      .order("created_at"),
    supabase
      .from("outreach")
      .select(
        "id, kind, subject, body, status, to_email, scheduled_for, sent_at, gmail_thread_id, engine, contacts(full_name, title)",
      )
      .eq("run_id", runId)
      .order("created_at"),
  ]);

  const threads = [...new Set((outreach.data ?? []).map((o) => o.gmail_thread_id).filter((t) => t !== null))];
  const replies = threads.length
    ? await supabase
        .from("inbound_messages")
        .select(
          "id, from_email, received_at, classification",
        )
        .in("gmail_thread_id", threads)
        .order("received_at")
    : { data: [] };

  return {
    run: run.data,
    events: events.data ?? [],
    outreach: outreach.data ?? [],
    replies: replies.data ?? [],
  };
}

export type RunDetail = NonNullable<Awaited<ReturnType<typeof getRunDetail>>>;

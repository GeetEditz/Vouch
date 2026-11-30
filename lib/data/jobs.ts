import "server-only";

import { searchTerm } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export const JOBS_PAGE_SIZE = 20;

export type JobFilters = {
  q: string;
  location: string;
  remote: boolean;
  exp: number | null;
  size: "" | "small" | "mid" | "large";
  within: number | null;
  min: number | null;
  hideRun: boolean;
  sort: "match" | "newest";
  page: number;
};

type ViewRow = Database["public"]["Views"]["job_feed"]["Row"];
export type JobRow = {
  [K in keyof ViewRow]: K extends "url" | "posted_at" | "verified_at" | "exp_min" | "exp_max" | "remote" | "company_size" | "reasons"
    ? ViewRow[K]
    : NonNullable<ViewRow[K]>;
};

export async function getJobs(filters: JobFilters) {
  const supabase = await createClient();
  // Blocked companies never appear.
  let query = supabase.from("job_feed").select("*", { count: "exact" }).eq("blocked", false).eq("is_duplicate", false);

  const term = searchTerm(filters.q);
  if (term) query = query.or(`company_name.ilike."%${term}%",title.ilike."%${term}%"`);
  const location = searchTerm(filters.location);
  if (location) query = query.ilike("location_text", `%${location}%`);
  if (filters.remote) query = query.eq("remote", true);
  if (filters.exp !== null) {
    // The job's range includes this many years; unstated bounds don't exclude.
    query = query
      .or(`exp_min.is.null,exp_min.lte.${filters.exp}`)
      .or(`exp_max.is.null,exp_max.gte.${filters.exp}`);
  }
  if (filters.size === "small") query = query.lt("company_size", 200);
  if (filters.size === "mid") query = query.gte("company_size", 200).lt("company_size", 1000);
  if (filters.size === "large") query = query.gte("company_size", 1000);
  if (filters.within !== null) {
    query = query.gte("posted_at", new Date(Date.now() - filters.within * 86_400_000).toISOString());
  }
  if (filters.min !== null) query = query.gte("score", filters.min);
  if (filters.hideRun) query = query.eq("already_run", false);

  query =
    filters.sort === "newest"
      ? query.order("posted_at", { ascending: false, nullsFirst: false })
      : query.order("score", { ascending: false });

  const start = (filters.page - 1) * JOBS_PAGE_SIZE;
  const [list, places] = await Promise.all([
    query.order("job_id").range(start, start + JOBS_PAGE_SIZE - 1),
    supabase.from("job_feed").select("locations").eq("blocked", false).limit(1000),
  ]);
  if (list.error && list.error.code !== "PGRST103") throw new Error("Couldn’t load jobs.");

  return {
    rows: (list.data ?? []) as JobRow[],
    total: list.count ?? 0,
    locations: [...new Set((places.data ?? []).flatMap((r) => r.locations ?? []))].sort(),
  };
}

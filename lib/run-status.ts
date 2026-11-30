import type { Database } from "@/lib/supabase/database.types";

export type RunStatus = Database["public"]["Enums"]["run_status"];

/** Shown after approving. Replace once the sender exists. */
export const APPROVED_NOTE = "Approved and queued. Sending isn’t built yet, so nothing has gone out.";

export const RUN_STATUS_LABELS: Record<RunStatus, string> = {
  queued: "Queued",
  finding_people: "Finding people",
  finding_emails: "Finding emails",
  drafting: "Drafting",
  awaiting_approval: "Awaiting approval",
  sending: "Sending",
  completed: "Completed",
  partial: "Partial",
  failed: "Failed",
  replied: "Replied",
  job_closed: "Job closed",
};

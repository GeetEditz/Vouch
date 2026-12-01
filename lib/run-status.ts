import type { Database } from "@/lib/supabase/database.types";

export type RunStatus = Database["public"]["Enums"]["run_status"];

/** Shown after approving. */
export const APPROVED_NOTE = "Approved. It will be sent from your Gmail within your sending hours.";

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

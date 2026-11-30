/**
 * Every event Vouch records, with its properties. Names are object_action in
 * snake_case. Capture functions accept only these, so there are no ad-hoc strings.
 */

type None = Record<string, never>;
type RunTrigger = "manual" | "auto";
type Engine = "rules" | "llm";
type OutreachKind = "referral" | "followup" | "auto_reply";

export type EventProps = {
  // Acquisition and onboarding
  signed_up: { method: "magic_link" | "google" | "unknown" };
  logged_in: { method: "magic_link" | "google" | "unknown" };
  onboarding_step_completed: { step: number; step_name: string };
  onboarding_completed: { duration_sec: number };
  resume_uploaded: { pages: number; parse_success: boolean; skills_count: number; engine: Engine };
  resume_parse_corrected: { fields_changed_count: number };
  // Setup
  gmail_connected: { scopes: string[] };
  gmail_disconnected: { reason: "user" | "expired" | "account_deleted" };
  gmail_token_expired: None;
  linkedin_profile_imported: None;
  template_saved: { kind: "referral" | "followup"; uses_spintax: boolean };
  settings_saved: { tab: string };
  autopilot_toggled: { on: boolean };
  outreach_mode_changed: { mode: string };
  intelligence_mode_changed: { mode: string };
  company_blocked: None;
  // Jobs
  jobs_viewed: { count_shown: number; filters_used: string[] };
  job_viewed: { match_score: number | null; source: string };
  job_link_pasted: { source_detected: string; extract_success: boolean };
  job_refreshed: { still_live: boolean | null };
  // Agent
  run_started: { trigger: RunTrigger; match_score: number | null; source: string };
  run_completed: { status: string; people_found: number; verified_emails: number; drafts_created: number; duration_sec: number };
  run_failed: { stage: string; error_code: string };
  job_closed_before_run: None;
  email_lookup: { method: "cache" | "job_post" | "linkedin_csv" | "pattern" | "api"; result: "verified" | "risky" | "invalid" | "none"; provider: string };
  // Outreach
  draft_approved: { count: number };
  draft_edited: None;
  email_sent: { kind: OutreachKind; followup_index: number };
  email_bounced: None;
  email_send_failed: { error_code: string };
  followup_scheduled: None;
  followups_cancelled: { reason: string };
  // Replies
  reply_received: { sentiment: string; categories: string[]; kind: string; engine: Engine; hours_since_sent: number | null };
  auto_reply_sent: { categories: string[] };
  needs_you_created: { reason: string };
  needs_you_resolved: { action: "approved" | "dismissed" };
  todo_created: { type: string };
  todo_completed: None;
  stop_received: None;
  suspicious_reply_flagged: None;
  // Outcomes
  referral_confirmed: None;
  interview_reported: None;
  // Billing and limits
  upgrade_viewed: None;
  plan_selected: { plan: string };
  checkout_started: None;
  plan_purchased: { plan: string; amount_inr: number };
  plan_expired: None;
  daily_limit_reached: None;
  plan_feature_locked_clicked: { feature: string };
};

export type EventName = keyof EventProps;

/** What is known about a person. No name, email, phone, salary or resume content. */
export type PersonProps = {
  plan: string;
  plan_status: "trial" | "active" | "expired";
  signup_date: string;
  onboarding_completed: boolean;
  gmail_connected: boolean;
  autopilot_on: boolean;
  outreach_mode: string;
  intelligence_mode: "rules" | "ai";
  target_roles: string[];
  experience_bucket: "0-1" | "1-3" | "3-5" | "5+" | "unknown";
  city: string;
};

export function experienceBucket(years: number | null | undefined): PersonProps["experience_bucket"] {
  if (years === null || years === undefined) return "unknown";
  if (years < 1) return "0-1";
  if (years < 3) return "1-3";
  if (years < 5) return "3-5";
  return "5+";
}

import {
  AlertCircle,
  Ban,
  Check,
  CircleDashed,
  Clock,
  FileText,
  Mail,
  PieChart,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { RUN_STATUS_LABELS, type RunStatus } from "@/lib/run-status";
import type { Database } from "@/lib/supabase/database.types";

/*
 * Status is encoded in grayscale, never colour alone:
 * filled = done, outline = waiting, gray with a pulsing dot = working,
 * red = needs attention. Every one also has an icon or dot.
 */
type Tone = "done" | "waiting" | "working" | "attention";

const VARIANT = {
  done: "default",
  waiting: "outline",
  working: "secondary",
  attention: "destructive",
} as const;

function Status({ tone, icon: Icon, label }: { tone: Tone; icon?: LucideIcon; label: string }) {
  return (
    <Badge variant={VARIANT[tone]}>
      {tone === "working" ? (
        <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-current" />
      ) : Icon ? (
        <Icon aria-hidden />
      ) : null}
      {label}
    </Badge>
  );
}

const RUN: Record<RunStatus, [Tone, LucideIcon?]> = {
  queued: ["waiting", Clock],
  finding_people: ["working"],
  finding_emails: ["working"],
  drafting: ["working"],
  awaiting_approval: ["waiting", FileText],
  sending: ["working"],
  completed: ["done", Check],
  partial: ["waiting", PieChart],
  failed: ["attention", AlertCircle],
  replied: ["done", Mail],
  job_closed: ["waiting", Ban],
};

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const [tone, icon] = RUN[status];
  return <Status tone={tone} icon={icon} label={RUN_STATUS_LABELS[status]} />;
}

type OutreachStatus = Database["public"]["Enums"]["outreach_status"];

const OUTREACH: Record<OutreachStatus, [Tone, LucideIcon, string]> = {
  draft: ["waiting", FileText, "Draft"],
  scheduled: ["waiting", Clock, "Scheduled"],
  sent: ["done", Check, "Sent"],
  failed: ["attention", AlertCircle, "Failed"],
  cancelled: ["waiting", Ban, "Cancelled"],
};

export function OutreachStatusBadge({ status }: { status: OutreachStatus }) {
  const [tone, icon, label] = OUTREACH[status];
  return <Status tone={tone} icon={icon} label={label} />;
}

export function EmailStatusBadge({
  status,
}: {
  status: Database["public"]["Enums"]["email_status"];
}) {
  const map = {
    verified: ["done", Check, "Verified"],
    risky: ["waiting", CircleDashed, "Risky"],
    invalid: ["attention", AlertCircle, "Invalid"],
    unknown: ["waiting", CircleDashed, "Unknown"],
  } as const;
  const [tone, icon, label] = map[status];
  return <Status tone={tone} icon={icon} label={label} />;
}

export function NeedsYouBadge() {
  return <Status tone="attention" icon={AlertCircle} label="Needs you" />;
}

/** Which engine produced something. */
export function EngineLabel({ engine }: { engine: "rules" | "llm" }) {
  return (
    <span className="num rounded-sm border px-1 text-[11px] text-muted-foreground">
      {engine === "llm" ? "AI" : "rules"}
    </span>
  );
}

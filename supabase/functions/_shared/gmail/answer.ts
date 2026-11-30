/**
 * Auto-replies: what to draft when a reply arrives, and what happens when its
 * delay ends. The writer decides what is safe to say; this decides when it moves.
 */
import { compose, type ComposeInput } from "../../../../lib/rules/auto-reply.ts";
import type { Classification } from "../../../../lib/rules/classify.ts";

/** Two machines answering each other must stop somewhere. */
export const MAX_AUTO_REPLIES = 3;
const LEARNING_DAYS = 7;

export type AnswerInput = {
  classification: Classification;
  settings: ComposeInput["settings"] & { delayMinutes: number };
  values: ComposeInput["values"];
  answered: ComposeInput["thread"]["answered"];
  /** Auto-replies already written in this thread. */
  repliesSoFar: number;
  userReplied: boolean;
  resumeAvailable: boolean;
  jobClosed: boolean;
  connectedAt: string;
  receivedAt: string;
};

export type Answer = {
  status: "pending" | "needs_user";
  body: string;
  categories: string[];
  confidence: number;
  attachResume: boolean;
  reasons: string[];
  sendAfter: string | null;
};

export function draftAnswer(input: AnswerInput, now: Date): Answer | null {
  const learningEnds = Date.parse(input.connectedAt) + LEARNING_DAYS * 86_400_000;
  const written = compose({
    classification: input.classification,
    settings: input.settings,
    values: input.values,
    thread: { startedByVouch: true, handled: false, userReplied: input.userReplied, answered: input.answered },
    resumeAvailable: input.resumeAvailable,
    jobClosed: input.jobClosed,
    learningUntil: learningEnds > now.getTime() ? new Date(learningEnds).toISOString() : null,
  });
  if (written.status === "none") return null;

  const reasons = [...written.reasons];
  if (input.repliesSoFar >= MAX_AUTO_REPLIES) reasons.push("this thread has had several automatic replies already");
  const status = written.status === "send" && !reasons.length ? "pending" : "needs_user";
  return {
    status,
    body: written.body,
    categories: input.classification.categories,
    confidence: input.classification.confidence,
    attachResume: written.attachResume,
    reasons,
    sendAfter: status === "pending" ? new Date(Date.parse(input.receivedAt) + input.settings.delayMinutes * 60_000).toISOString() : null,
  };
}

export type Release = { action: "queue" } | { action: "skip" } | { action: "hold"; reason: string };

/** The delay has passed. Anything that changed meanwhile wins over sending. */
export function releaseAnswer(state: { sendingOn: boolean; userReplied: boolean; jobClosed: boolean; newerMessage: boolean }): Release {
  if (state.userReplied) return { action: "skip" };
  if (state.newerMessage) return { action: "hold", reason: "they wrote again" };
  if (state.jobClosed) return { action: "hold", reason: "the job has closed" };
  // Never queued while sending is off: an old reply must not go out days later.
  if (!state.sendingOn) return { action: "hold", reason: "sending is switched off" };
  return { action: "queue" };
}

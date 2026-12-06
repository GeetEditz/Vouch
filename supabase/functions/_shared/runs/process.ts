/**
 * One run, from "find people" to drafts waiting for approval. Nothing here sends
 * mail. Storage and providers are injected; running it twice is harmless.
 */
import type { EventName, EventProps } from "../../../../lib/analytics/events.ts";
import { cleanCompany, cleanJobTitle, writeEmail } from "../../../../lib/rules/email.ts";
import type { Providers } from "../providers/index.ts";
import { rankPeople, type Ranked } from "../providers/rank.ts";
import { ProviderError, type EmailStatus, type Person } from "../providers/types.ts";

export type RunContext = {
  runId: string;
  userId: string;
  job: { title: string; url: string; location: string };
  company: { id: string; name: string; domain: string | null };
  sender: { name: string; headline: string; experienceLine: string; schools: string[] };
  template: { subject: string; body: string };
  contactsWanted: number;
  roleLines?: { manager?: string; recruiter?: string };
  /** Drafts already written for this run. */
  existingDrafts: number;
  /** The user asked for AI wording, for emails and for this template. */
  wantsAi?: boolean;
};

export type RunStore = {
  load(runId: string): Promise<RunContext | null>;
  status(runId: string, status: "finding_people" | "finding_emails" | "drafting" | "awaiting_approval" | "failed", error?: string): Promise<void>;
  event(context: RunContext, type: string, message: string): Promise<void>;
  /** Analytics, when it is on. Never required. */
  track?<E extends EventName>(context: RunContext, event: E, properties: EventProps[E]): void;
  /** Remembers a website that was looked up, so it isn't paid for again. */
  saveWebsite(companyId: string, domain: string): Promise<void>;
  /** Saves the person and links them to the run. */
  saveContact(
    context: RunContext,
    contact: { person: Person; email: string | null; status: EmailStatus; source: string; rank: number; reason: string },
  ): Promise<string>;
  /** Already emailed by this user, or on the suppression list. */
  unavailable(userId: string, email: string): Promise<boolean>;
  saveDraft(context: RunContext, draft: { contactId: string; to: string; subject: string; body: string; aiModel?: string }): Promise<boolean>;
  /** AI rewording, when it is available and the day's allowance isn't used. */
  personalise?(context: RunContext, email: { body: string; contactTitle: string }): Promise<{ body: string; model: string } | null>;
  notify(context: RunContext, type: "run_completed" | "run_failed", title: string, body: string): Promise<void>;
};

/** Lookups cost money, so a run stops here even if it wants more. */
const MAX_LOOKUPS = 12;

async function domainFor(context: RunContext, providers: Providers, store: RunStore): Promise<string | null> {
  const { company } = context;
  if (company.domain) return company.domain;
  // Stand-ins invent the address anyway, so they don't need the real domain.
  if (providers.emails.name === "mock") return `${company.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.example`;
  const found = (await providers.emails.websiteOf?.(cleanCompany(company.name))) ?? null;
  if (found) await store.saveWebsite(company.id, found);
  return found;
}

async function fail(store: RunStore, context: RunContext, message: string, stage = "setup", code = "unknown") {
  store.track?.(context, "run_failed", { stage, error_code: code });
  await store.status(context.runId, "failed", message);
  await store.event(context, "failed", message);
  await store.notify(context, "run_failed", `Run failed: ${context.company.name}`, message);
  return { status: "failed" as const, drafts: 0, message };
}

export async function processRun(runId: string, store: RunStore, providers: Providers | null) {
  const context = await store.load(runId);
  if (!context) return { status: "failed" as const, drafts: 0, message: "run not found" };

  // A repeat of a run that already got as far as drafting.
  if (context.existingDrafts > 0) {
    await store.status(runId, "awaiting_approval");
    return { status: "awaiting_approval" as const, drafts: context.existingDrafts, message: "" };
  }
  if (!providers) return fail(store, context, "Finding people isn’t set up yet.");
  const startedAt = Date.now();
  let stage = "finding_people";
  let peopleFound = 0;
  const company = cleanCompany(context.company.name);
  const jobTitle = cleanJobTitle(context.job.title);

  try {
    // Checked first: without a website there is no point paying for a people search.
    const domain = await domainFor(context, providers, store);
    if (!domain) return await fail(store, context, "We don’t know this company’s website, so we can’t work out addresses.", "finding_people", "no_website");

    await store.status(runId, "finding_people");
    const people = await providers.people.find({
      company,
      roleKeywords: [jobTitle, "engineering manager", "recruiter"],
      location: context.job.location,
      limit: MAX_LOOKUPS,
    });
    const ranked = rankPeople(people, { jobTitle, schools: context.sender.schools, excludeName: context.sender.name });
    peopleFound = ranked.length;
    if (!ranked.length) {
      return await fail(
        store,
        context,
        `We couldn’t find anyone at ${company}. This usually means a small company with few public profiles. Try another job.`,
        stage,
        "no_people",
      );
    }
    await store.event(context, "people_found", `Found ${ranked.length} ${ranked.length === 1 ? "person" : "people"} at ${company}.`);

    stage = "finding_emails";
    await store.status(runId, "finding_emails");
    const chosen: { entry: Ranked; contactId: string; email: string }[] = [];
    const taken = new Set<string>();
    // Why each person we looked at was not used, for the failure message.
    const skipped = { noAddress: 0, unverified: 0, unavailable: 0 };
    let looked = 0;
    for (const entry of ranked.slice(0, MAX_LOOKUPS)) {
      if (chosen.length >= context.contactsWanted) break;
      const found = await providers.emails.find(entry.person, domain);
      looked++;
      const email = found.email?.toLowerCase() ?? null;
      store.track?.(context, "email_lookup", {
        method: found.source === "pattern" ? "pattern" : "api",
        result: !email ? "none" : found.status === "verified" ? "verified" : found.status === "invalid" ? "invalid" : "risky",
        provider: providers.emails.name,
      });
      if (email && taken.has(email)) continue;
      if (email) taken.add(email);
      const contactId = await store.saveContact(context, {
        person: entry.person,
        email,
        status: found.status,
        source: found.source,
        rank: entry.rank,
        reason: entry.reason,
      });
      // Only checked addresses, and never someone already emailed or suppressed.
      if (!email) skipped.noAddress++;
      else if (found.status !== "verified") skipped.unverified++;
      else if (await store.unavailable(context.userId, email)) skipped.unavailable++;
      else chosen.push({ entry, contactId, email });
    }
    if (!chosen.length) {
      const reasons = [
        skipped.noAddress ? `${skipped.noAddress} with no address found` : "",
        skipped.unverified ? `${skipped.unverified} with an address that couldn’t be verified` : "",
        skipped.unavailable ? `${skipped.unavailable} already emailed or opted out` : "",
      ].filter(Boolean);
      const who = `${looked} ${looked === 1 ? "person" : "people"}`;
      return await fail(
        store,
        context,
        `Found ${who} at ${company}, but none has a verified work email (${reasons.join("; ")}). Vouch only writes to verified addresses, so nothing was drafted.`,
        stage,
        "no_verified",
      );
    }
    await store.event(context, "emails_verified", `Verified ${chosen.length} of ${context.contactsWanted} wanted.`);

    stage = "drafting";
    await store.status(runId, "drafting");
    let drafts = 0;
    const problems = new Set<string>();
    for (const [position, { entry, contactId, email }] of chosen.entries()) {
      const written = writeEmail({
        template: context.template,
        values: {
          my_name: context.sender.name,
          my_headline: context.sender.headline,
          experience_line: context.sender.experienceLine,
          job_title: context.job.title,
          company_name: context.company.name,
          job_link: context.job.url,
        },
        contact: { fullName: entry.person.fullName, title: entry.person.title },
        seed: runId,
        position,
        roleLines: context.roleLines,
      });
      if (written.status === "blocked") {
        written.blockedBy.forEach((problem) => problems.add(problem));
        continue;
      }
      const reworded = context.wantsAi ? await store.personalise?.(context, { body: written.body, contactTitle: entry.person.title }) : null;
      const draft = { contactId, to: email, subject: written.subject, body: reworded?.body ?? written.body, ...(reworded ? { aiModel: reworded.model } : {}) };
      if (await store.saveDraft(context, draft)) drafts++;
    }
    if (!drafts) {
      const why = problems.size ? `Your referral email needs a fix: ${[...problems].join(", ")}.` : "No draft could be saved.";
      return await fail(store, context, why, stage, problems.size ? "template" : "not_saved");
    }

    await store.status(runId, "awaiting_approval");
    const summary = `${drafts} ${drafts === 1 ? "draft is" : "drafts are"} waiting for your approval.`;
    await store.event(context, "drafted", summary);
    store.track?.(context, "run_completed", { status: "awaiting_approval", people_found: peopleFound, verified_emails: chosen.length, drafts_created: drafts, duration_sec: Math.round((Date.now() - startedAt) / 1000) });
    await store.notify(context, "run_completed", `Drafts ready: ${company}`, summary);
    return { status: "awaiting_approval" as const, drafts, message: summary };
  } catch (error) {
    // Provider messages are written for people and never contain keys.
    const message = error instanceof ProviderError ? `${error.message}. Try again later.` : "Something went wrong during the run.";
    return await fail(store, context, message, stage, error instanceof ProviderError ? "provider" : "crash");
  }
}

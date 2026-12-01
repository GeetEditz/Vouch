"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { aiConfigFrom } from "@/lib/ai/email";
import { verifyJob } from "@/lib/jobs/verify-job";
import { logError } from "@/lib/log";
import { authorise, TOO_MANY, withinLimit } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import { writeEmail } from "@/lib/rules/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { providersFrom } from "@/supabase/functions/_shared/providers";
import { ProviderError } from "@/supabase/functions/_shared/providers/types";
import { supabaseRunStore } from "@/supabase/functions/_shared/runs/supabase-store";

const input = z.object({
  jobId: z.uuid(),
  fullName: z.string().trim().min(2, "Enter their name.").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter their work email address.")),
  title: z.string().trim().max(100),
});

const refuse = (error: string) => ({ ok: false as const, error });

const REFUSALS: Record<string, string> = {
  run_limit_reached: "You have no runs left today.",
  company_blocked: "You’ve blocked this company.",
  company_paused: "This company is paused because someone there said no.",
  job_closed: "This job just closed.",
  job_not_found: "That job isn’t available.",
};

const BUSY = ["queued", "finding_people", "finding_emails", "drafting"];

/**
 * A referral to someone the user already knows. Same rules as a run: the address
 * must verify, nobody is asked twice, at most four per company, and the result is
 * a draft that waits for approval.
 */
export async function addKnownContact(values: z.input<typeof input>): Promise<ActionResult> {
  const parsed = input.safeParse(values);
  if (!parsed.success) return refuse(parsed.error.issues[0]?.message ?? "Check the details.");
  const { jobId, fullName, email, title } = parsed.data;
  const auth = await authorise("verify");
  if (!auth.ok) return auth;
  const userId = auth.user.id;

  const providers = providersFrom((name) => process.env[name]);
  if (!providers?.emails.verify) return refuse("Checking addresses isn’t set up yet.");

  const admin = createAdminClient();
  const store = supabaseRunStore(admin, aiConfigFrom((name) => process.env[name]));

  const job = (await admin.from("jobs").select("company_id, created_by").eq("id", jobId).maybeSingle()).data;
  if (!job?.company_id || (job.created_by && job.created_by !== userId)) return refuse(REFUSALS.job_not_found!);
  const companyId = job.company_id;

  const existing = (await admin.from("runs").select("id, status").eq("user_id", userId).eq("job_id", jobId).maybeSingle()).data;
  if (existing && BUSY.includes(existing.status)) return refuse("The agent is still working on this job. Try again in a minute.");
  if (existing?.status === "replied") return refuse("Someone at this company already replied.");
  if (existing?.status === "job_closed") return refuse(REFUSALS.job_closed!);

  const [blocked, paused] = await Promise.all([
    admin.rpc("is_company_blocked", { uid: userId, cid: companyId }),
    admin.from("company_cooldowns").select("until").eq("user_id", userId).eq("company_id", companyId).gt("until", new Date().toISOString()).maybeSingle(),
  ]);
  if (blocked.data) return refuse(REFUSALS.company_blocked!);
  if (paused.data) return refuse(REFUSALS.company_paused!);

  // Both checked before an address check is paid for.
  if (await store.unavailable(userId, email)) return refuse("You’ve already asked this person, or they asked not to be contacted.");
  if (existing) {
    const [drafts, settings] = await Promise.all([
      admin.from("outreach").select("id", { count: "exact", head: true }).eq("run_id", existing.id).eq("kind", "referral").neq("status", "cancelled"),
      admin.from("settings").select("outreach").eq("user_id", userId).maybeSingle(),
    ]);
    const wanted = Number((settings.data?.outreach as { contactsPerCompany?: number } | null)?.contactsPerCompany ?? 4);
    const limit = Math.min(4, Math.max(1, wanted || 4));
    if ((drafts.count ?? 0) >= limit) return refuse(`This job already has ${limit} people, your limit per company.`);
  }

  if (!(await withinLimit("knownContact", userId))) return TOO_MANY;
  let verdict;
  try {
    verdict = await providers.emails.verify(email);
  } catch (error) {
    return refuse(error instanceof ProviderError ? `${error.message}. Try again later.` : "Couldn’t check that address.");
  }
  if (verdict !== "verified") {
    return refuse("We couldn’t verify that address, so nothing was saved. Use their work address; personal ones often can’t be verified.");
  }

  let runId = existing?.id;
  if (!runId) {
    if ((await verifyJob(jobId)) === "closed") return refuse(REFUSALS.job_closed!);
    const created = await admin.rpc("create_run", { uid: userId, jid: jobId });
    if (created.error || !created.data) {
      if (!REFUSALS[created.error?.message ?? ""]) logError("create_run", { code: created.error?.code });
      return refuse(REFUSALS[created.error?.message ?? ""] ?? "Couldn’t add them. Try again.");
    }
    runId = created.data;
    // Taken at once, so the background worker doesn't also search for people.
    const claimed = await admin.rpc("claim_run", { only_run: runId });
    if (claimed.error || !claimed.data?.length) return refuse("The agent started on this job. Try again in a minute.");
  }

  try {
    // A saved contact is shared with other users, so an existing name is left alone.
    const known = await admin.from("contacts").select("id, email_status").eq("company_id", companyId).eq("email", email).maybeSingle();
    if (known.error) throw new Error(known.error.message);
    let contactId = known.data?.id;
    if (!contactId) {
      const added = await admin
        .from("contacts")
        .insert({ company_id: companyId, full_name: fullName, title: title || null, email, email_status: "verified", source: "manual" })
        .select("id")
        .single();
      if (added.error) throw new Error(added.error.message);
      contactId = added.data.id;
    } else if (known.data?.email_status !== "verified") {
      await admin.from("contacts").update({ email_status: "verified" }).eq("id", contactId);
    }
    const linked = await admin
      .from("run_contacts")
      .upsert({ run_id: runId, user_id: userId, contact_id: contactId, rank: 0, reason: "Added by you" }, { onConflict: "run_id,contact_id", ignoreDuplicates: true });
    if (linked.error) throw new Error(linked.error.message);

    const context = await store.load(runId);
    if (!context) throw new Error("run not found");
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
      contact: { fullName, title },
      seed: runId,
      position: context.existingDrafts,
      roleLines: context.roleLines,
    });
    if (written.status === "blocked") {
      const why = `Your referral email needs a fix: ${written.blockedBy.join(", ")}.`;
      if (!existing) await store.status(runId, "failed", why);
      return refuse(why);
    }
    const reworded = context.wantsAi ? await store.personalise?.(context, { body: written.body, contactTitle: title }) : null;
    const saved = await store.saveDraft(context, {
      contactId,
      to: email,
      subject: written.subject,
      body: reworded?.body ?? written.body,
      ...(reworded ? { aiModel: reworded.model } : {}),
    });
    if (!saved) throw new Error("draft refused");
    await store.status(runId, "awaiting_approval");
    await store.event(context, "drafted", "A draft to someone you added is waiting for your approval.");
  } catch (error) {
    logError("known_contact", { runId, reason: error instanceof Error ? error.message : "unknown" });
    // A new run left half done would be picked up and searched by the worker.
    if (!existing) await store.status(runId, "failed", "Couldn’t add that person.");
    return refuse("Couldn’t add them. Try again.");
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

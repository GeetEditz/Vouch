/** RunStore over a service-role client, shared by the app and the worker. */
import { experienceLine } from "../../../../lib/experience-line.ts";
import { personaliseEmail, type AiConfig } from "../../../../lib/ai/email.ts";
import { DEFAULT_TEMPLATES } from "../../../../lib/templates.ts";
import { list, num, obj, str } from "../sources/read.ts";
import type { RunContext, RunStore } from "./process.ts";

type Result = { data: unknown; error: { message: string; code?: string } | null; count?: number | null };
// The subset of the query builder used here.
type Query = PromiseLike<Result> & {
  select(columns: string, options?: { count: "exact"; head: boolean }): Query;
  eq(column: string, value: unknown): Query;
  neq(column: string, value: unknown): Query;
  is(column: string, value: null): Query;
  limit(count: number): Query;
  maybeSingle(): Query;
  single(): Query;
  insert(row: object): Query;
  upsert(row: object, options?: { onConflict?: string; ignoreDuplicates?: boolean }): Query;
  update(row: object): Query;
};
export type RunClient = { from(table: string): unknown };

function read(result: Result): unknown {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

type Rpc = { rpc(name: string, args: object): PromiseLike<{ data: unknown; error: unknown }> };

export function supabaseRunStore(client: RunClient, ai: AiConfig | null = null): RunStore {
  const table = (name: string) => client.from(name) as Query;

  return {
    async load(runId) {
      const run = obj(read(await table("runs").select("id, user_id, jobs(title, url, locations, companies(id, name, domain))").eq("id", runId).maybeSingle()));
      if (!run.id) return null;
      const userId = str(run.user_id);
      const job = obj(run.jobs);
      const company = obj(job.companies);

      const [profileResult, settingsResult, templateResult, draftResult] = await Promise.all([
        table("profiles").select("full_name, headline, experience_years, internship_months, background").eq("id", userId).single(),
        table("settings").select("outreach, intelligence").eq("user_id", userId).maybeSingle(),
        table("templates").select("subject, body, ai_personalise").eq("user_id", userId).eq("kind", "referral").maybeSingle(),
        table("outreach").select("id", { count: "exact", head: true }).eq("run_id", runId).neq("status", "cancelled"),
      ]);
      const profile = obj(read(profileResult));
      const background = obj(profile.background);
      const template = obj(read(templateResult));
      read(draftResult);
      const outreach = obj(obj(read(settingsResult)).outreach);
      const wanted = num(outreach.contactsPerCompany) ?? 4;
      const work = list(background.work).map(obj).map((w) => ({ title: str(w.title), company: str(w.company), period: str(w.period) }));
      const education = list(background.education).map(obj).map((e) => ({ degree: str(e.degree), school: str(e.school), year: str(e.year) }));
      const headline = str(profile.headline);

      return {
        runId,
        userId,
        job: { title: str(job.title), url: str(job.url), location: str(list(job.locations)[0]) },
        company: { id: str(company.id), name: str(company.name), domain: str(company.domain) || null },
        sender: {
          name: str(profile.full_name),
          headline,
          experienceLine: experienceLine({
            headline,
            experienceYears: typeof profile.experience_years === "number" ? profile.experience_years : null,
            internshipMonths: num(profile.internship_months) ?? 0,
            work,
            education,
          }),
          schools: education.map((e) => e.school).filter(Boolean),
        },
        template: {
          subject: str(template.subject) || DEFAULT_TEMPLATES.referral.subject,
          body: str(template.body) || DEFAULT_TEMPLATES.referral.body,
        },
        contactsWanted: Math.min(4, Math.max(1, wanted)),
        existingDrafts: draftResult.count ?? 0,
        wantsAi: template.ai_personalise !== false && obj(obj(obj(read(settingsResult)).intelligence).overrides).emailWriting === "ai",
        roleLines: { manager: str(outreach.managerLine), recruiter: str(outreach.recruiterLine) },
      } satisfies RunContext;
    },

    async status(runId, status, error) {
      // A run closed or answered meanwhile keeps its state.
      read(await table("runs").update({ status, error: error ?? null, locked_at: new Date().toISOString() }).eq("id", runId).neq("status", "job_closed").neq("status", "replied"));
    },

    async event(context, type, message) {
      read(await table("run_events").insert({ run_id: context.runId, user_id: context.userId, type, message }));
    },

    async saveWebsite(companyId, domain) {
      // Another company may already hold it; then it is simply not remembered.
      await table("companies").update({ domain }).eq("id", companyId).is("domain", null);
    },

    async saveContact(context, contact) {
      const row = {
        company_id: context.company.id,
        full_name: contact.person.fullName,
        title: contact.person.title || null,
        linkedin_url: contact.person.linkedinUrl,
        email: contact.email,
        email_status: contact.status,
        source: contact.source,
      };
      const saved = contact.email
        ? await table("contacts").upsert(row, { onConflict: "company_id,email" }).select("id").single()
        : await table("contacts").insert(row).select("id").single();
      const id = str(obj(read(saved)).id);
      read(await table("run_contacts").upsert(
        { run_id: context.runId, user_id: context.userId, contact_id: id, rank: contact.rank, reason: contact.reason },
        { onConflict: "run_id,contact_id", ignoreDuplicates: true },
      ));
      return id;
    },

    async unavailable(userId, email) {
      const [suppressed, sent] = await Promise.all([
        table("suppression_list").select("email").eq("email", email).limit(1),
        table("outreach").select("id").eq("user_id", userId).eq("to_email", email).eq("kind", "referral").neq("status", "cancelled").limit(1),
      ]);
      return list(read(suppressed)).length > 0 || list(read(sent)).length > 0;
    },

    ...(ai
      ? {
          async personalise(context, email) {
            // Counted first: over the day's limit, the rules email is used.
            const allowed = await (client as unknown as Rpc).rpc("consume_ai_call", { uid: context.userId, ai_feature: "emailWriting" });
            if (allowed.error || allowed.data !== true) return null;
            return personaliseEmail(ai, { body: email.body, contactTitle: email.contactTitle, jobLink: context.job.url });
          },
        }
      : {}),

    async saveDraft(context, draft) {
      const result = await table("outreach").insert({
        user_id: context.userId,
        run_id: context.runId,
        contact_id: draft.contactId,
        to_email: draft.to,
        kind: "referral",
        subject: draft.subject,
        body: draft.body,
        ...(draft.aiModel ? { engine: "llm", ai_model: draft.aiModel } : {}),
        status: "draft",
      });
      // The database has the last word on who may be written to.
      return !result.error;
    },

    async notify(context, type, title, body) {
      read(await table("notifications").insert({ user_id: context.userId, type, title, body, link: "/activity" }));
    },
  };
}

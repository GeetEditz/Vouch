/** A run from start to drafts, with an in-memory store and canned providers. */
import { describe, expect, it } from "vitest";

import { DEFAULT_TEMPLATES, OPT_OUT_LINE } from "@/lib/templates";
import type { Providers } from "@/supabase/functions/_shared/providers";
import { ProviderError, type EmailStatus, type Person } from "@/supabase/functions/_shared/providers/types";
import { processRun, type RunContext, type RunStore } from "@/supabase/functions/_shared/runs/process";

const context = (over: Partial<RunContext> = {}): RunContext => ({
  runId: "run-1",
  userId: "user-1",
  job: { title: "Frontend Engineer", url: "https://careers.northwind.example/1", location: "Pune" },
  company: { id: "c1", name: "Northwind Pvt Ltd", domain: "northwind.example" },
  sender: { name: "Asha Rao", headline: "Developer", experienceLine: "a Developer with 3 years of experience", schools: [] },
  template: DEFAULT_TEMPLATES.referral,
  contactsWanted: 2,
  existingDrafts: 0,
  ...over,
});

const names = ["Priya Iyer", "Rahul Verma", "Neha Nair", "Arjun Shah"];

function providers(statuses: Record<string, EmailStatus> = {}, people: string[] = names): Providers {
  return {
    people: {
      name: "test",
      find: async () => people.map((fullName): Person => ({ fullName, title: "Software Engineer", about: "", linkedinUrl: null })),
    },
    emails: {
      name: "test",
      find: async (person) => ({
        email: `${person.fullName.split(" ")[0]!.toLowerCase()}@northwind.example`,
        status: statuses[person.fullName] ?? "verified",
        source: "test",
      }),
    },
  };
}

function memory(start: RunContext, taken: string[] = [], refuse: string[] = []) {
  const log = { statuses: [] as string[], events: [] as string[], contacts: [] as string[], drafts: [] as { to: string; subject: string; body: string }[], notes: [] as string[] };
  const store: RunStore = {
    load: async () => start,
    status: async (_id, status, error) => void log.statuses.push(error ? `${status}: ${error}` : status),
    event: async (_c, type) => void log.events.push(type),
    saveWebsite: async () => {},
    saveContact: async (_c, contact) => {
      log.contacts.push(`${contact.person.fullName} ${contact.status}`);
      return `id-${log.contacts.length}`;
    },
    unavailable: async (_u, email) => taken.includes(email),
    saveDraft: async (_c, draft) => (refuse.includes(draft.to) ? false : (log.drafts.push(draft), true)),
    notify: async (_c, type) => void log.notes.push(type),
  };
  return { store, log };
}

describe("processing a run", () => {
  it("drafts for as many verified people as wanted, then waits for approval", async () => {
    const { store, log } = memory(context());
    const result = await processRun("run-1", store, providers());
    expect(result).toMatchObject({ status: "awaiting_approval", drafts: 2 });
    expect(log.statuses).toEqual(["finding_people", "finding_emails", "drafting", "awaiting_approval"]);
    expect(log.events).toEqual(["people_found", "emails_verified", "drafted"]);
    expect(log.contacts).toHaveLength(2);
    expect(log.drafts.map((d) => d.to)).toEqual(["priya@northwind.example", "rahul@northwind.example"]);
    expect(log.drafts[0]!.body).toContain("Hi Priya,");
    expect(log.drafts[0]!.body).not.toContain(OPT_OUT_LINE);
    expect(log.drafts[0]!.body.trimEnd()).toMatch(/Thanks,\n.+$/);
    expect(log.drafts[0]!.subject).toContain("at Northwind");
    expect(log.notes).toEqual(["run_completed"]);
  });

  it("skips unverified, already emailed and suppressed addresses", async () => {
    const { store, log } = memory(context(), ["rahul@northwind.example"]);
    await processRun("run-1", store, providers({ "Priya Iyer": "risky" }));
    expect(log.drafts.map((d) => d.to)).toEqual(["neha@northwind.example", "arjun@northwind.example"]);
    // Everyone looked at is still recorded, with why they weren't used visible.
    expect(log.contacts).toContain("Priya Iyer risky");
  });

  it("drafts nothing when no address is verified", async () => {
    const { store, log } = memory(context());
    const statuses = Object.fromEntries(names.map((n) => [n, "unknown" as const]));
    expect(await processRun("run-1", store, providers(statuses))).toMatchObject({ status: "failed" });
    expect(log.drafts).toEqual([]);
    expect(log.statuses.at(-1)).toBe(
      "failed: Found 4 people at Northwind, but none has a verified work email (4 with an address that couldn’t be verified). Vouch only writes to verified addresses, so nothing was drafted.",
    );
    expect(log.notes).toEqual(["run_failed"]);
  });

  it.each<[string, Partial<RunContext>, Providers | null, string]>([
    ["there are no providers", {}, null, "isn’t set up"],
    ["the company has no website", { company: { id: "c1", name: "Northwind", domain: null } }, providers(), "website"],
    ["nobody is found", {}, providers({}, []), "couldn’t find anyone"],
    ["the template is broken", { template: { subject: "Hi", body: "Hi {{salary}}" } }, providers(), "unknown variable salary"],
  ])("fails clearly when %s", async (_why, over, using, message) => {
    const { store, log } = memory(context(over));
    expect(await processRun("run-1", store, using)).toMatchObject({ status: "failed" });
    expect(log.statuses.at(-1)).toContain(message);
    expect(log.drafts).toEqual([]);
  });

  it("looks up a missing website once and remembers it", async () => {
    const { store } = memory(context({ company: { id: "c1", name: "Northwind", domain: null } }));
    const saved: string[] = [];
    store.saveWebsite = async (id, domain) => void saved.push(`${id} ${domain}`);
    const using = providers();
    const domains: string[] = [];
    const find = using.emails.find;
    using.emails = { ...using.emails, websiteOf: async () => "northwind.example", find: async (person, domain) => (domains.push(domain), find(person, domain)) };
    expect(await processRun("run-1", store, using)).toMatchObject({ status: "awaiting_approval" });
    expect(saved).toEqual(["c1 northwind.example"]);
    expect(new Set(domains)).toEqual(new Set(["northwind.example"]));
  });

  it("fails when the database refuses every recipient", async () => {
    const { store, log } = memory(context(), [], ["priya@northwind.example", "rahul@northwind.example"]);
    expect(await processRun("run-1", store, providers())).toMatchObject({ status: "failed" });
    expect(log.statuses.at(-1)).toContain("No draft could be saved");
  });

  it("reports a provider's refusal without internals", async () => {
    const { store, log } = memory(context());
    const failing = providers();
    failing.people.find = async () => Promise.reject(new ProviderError("SerpApi limit reached", true));
    await processRun("run-1", store, failing);
    expect(log.statuses.at(-1)).toBe("failed: SerpApi limit reached. Try again later.");
    failing.people.find = async () => Promise.reject(new Error("password=hunter2"));
    await processRun("run-1", store, failing);
    expect(log.statuses.at(-1)).toBe("failed: Something went wrong during the run.");
  });

  it("does nothing new when run again after drafting", async () => {
    const { store, log } = memory(context({ existingDrafts: 2 }));
    expect(await processRun("run-1", store, null)).toMatchObject({ status: "awaiting_approval", drafts: 2 });
    expect(log.drafts).toEqual([]);
  });

  it("copes with a run that no longer exists", async () => {
    const { store } = memory(context());
    store.load = async () => null;
    expect(await processRun("gone", store, providers())).toMatchObject({ status: "failed" });
  });
});

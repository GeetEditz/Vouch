"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { trackServer } from "@/lib/analytics/server";
import { revokeStoredToken } from "@/lib/gmail/revoke-stored";
import { refreshMatches } from "@/lib/matching/refresh";
import { authorise } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import {
  autopilotSchema,
  autoReplySchema,
  followupSchema,
  intelligenceSchema,
  outreachSchema,
} from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/lib/supabase/database.types";

const sections = z.discriminatedUnion("section", [
  z.object({ section: z.literal("autopilot"), value: autopilotSchema }),
  z.object({ section: z.literal("auto_reply"), value: autoReplySchema }),
  z.object({ section: z.literal("followup"), value: followupSchema }),
  z.object({ section: z.literal("outreach"), value: outreachSchema }),
  z.object({ section: z.literal("intelligence"), value: intelligenceSchema }),
]);

function done(): ActionResult {
  revalidatePath("/", "layout");
  return { ok: true };
}

const failed = { ok: false, error: "Couldn’t save. Try again." } as const;

export async function saveSettings(input: { section: string; value: unknown }): Promise<ActionResult> {
  const parsed = sections.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the values and try again." };
  }

  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const supabase = await createClient();
  const { section, value } = parsed.data;
  // A computed key widens to an index signature; the schema above limits it to real columns.
  const changes = { [section]: value as Json } as Database["public"]["Tables"]["settings"]["Update"];
  const { error } = await supabase.from("settings").update(changes).eq("user_id", user.id);
  if (error) return failed;
  trackServer(user.id, "settings_saved", { tab: section });
  if (parsed.data.section === "autopilot") trackServer(user.id, "autopilot_toggled", { on: parsed.data.value.mode === "autopilot" });
  if (parsed.data.section === "outreach") trackServer(user.id, "outreach_mode_changed", { mode: parsed.data.value.mode ?? "default" });
  if (parsed.data.section === "intelligence") trackServer(user.id, "intelligence_mode_changed", { mode: parsed.data.value.mode });
  // Target roles, places and remote all change what matches.
  if (section === "autopilot") await refreshMatches(user.id);
  return done();
}

const template = z.object({
  kind: z.enum(["referral", "followup"]),
  subject: z.string().trim().min(1, "Add a subject").max(200),
  body: z.string().trim().min(1, "The message can’t be empty").max(5000),
  attachResume: z.boolean(),
  aiPersonalise: z.boolean(),
});

export async function saveTemplates(input: z.input<typeof template>[]): Promise<ActionResult> {
  const parsed = z.array(template).min(1).max(2).safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the template." };

  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const supabase = await createClient();
  const { error } = await supabase.from("templates").upsert(
    parsed.data.map((t) => ({
      user_id: user.id,
      kind: t.kind,
      subject: t.subject,
      body: t.body,
      attach_resume: t.attachResume,
      ai_personalise: t.aiPersonalise,
    })),
    { onConflict: "user_id,kind" },
  );
  if (error) return failed;
  for (const t of parsed.data) trackServer(user.id, "template_saved", { kind: t.kind, uses_spintax: /\{[^{}]*\|[^{}]*\}/.test(t.body) });
  return done();
}

const company = z.string().trim().min(2, "Enter a company name or domain").max(120);

export async function blockCompany(input: string): Promise<ActionResult> {
  const parsed = company.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };

  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const supabase = await createClient();
  const value = parsed.data;
  // "acme.com" or "https://www.acme.com/jobs" is a domain; anything else is a name.
  const host = value
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]!;
  const isDomain = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host);

  const { error } = await supabase
    .from("blocked_companies")
    .insert(isDomain ? { user_id: user.id, domain: host, name: "" } : { user_id: user.id, name: value });
  if (error) {
    return { ok: false, error: error.code === "23505" ? "That company is already blocked." : failed.error };
  }
  trackServer(user.id, "company_blocked", {});
  return done();
}

export async function unblockCompany(id: string): Promise<ActionResult> {
  const parsed = z.guid().safeParse(id);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  const auth = await authorise();
  if (!auth.ok) return auth;
  const supabase = await createClient();
  const { error } = await supabase.from("blocked_companies").delete().eq("id", parsed.data);
  return error ? failed : done();
}

export async function disconnectGmail(): Promise<ActionResult> {
  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  // Users can read but not write connections, so this runs with the admin client.
  await revokeStoredToken(user.id);
  const admin = createAdminClient();
  const { error } = await admin
    .from("connected_accounts")
    .delete()
    .eq("user_id", user.id)
    .eq("provider", "google");
  if (error) return failed;
  trackServer(user.id, "gmail_disconnected", { reason: "user" });
  return done();
}

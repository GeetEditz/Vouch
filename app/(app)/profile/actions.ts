"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { fieldsChanged } from "@/lib/resume-corrections";
import { requireUser } from "@/lib/session";
import { trackServer } from "@/lib/analytics/server";
import { refreshMatches } from "@/lib/matching/refresh";
import { revokeStoredToken } from "@/lib/gmail/revoke-stored";
import { logError } from "@/lib/log";
import { backgroundSchema, basicsSchema, linksSchema, talentSchema } from "@/lib/profile";
import { authorise } from "@/lib/rate-limit";
import { unknownSkillTerms } from "@/lib/rules/misses";
import { storedResumeSchema, type StoredResume } from "@/lib/resume/proposal";
import { parseResumePdf } from "@/lib/resume/read-pdf";
import type { ActionResult } from "@/lib/result";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the values and try again.";
}

async function updateProfile(changes: ProfileUpdate): Promise<ActionResult> {
  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(changes).eq("id", user.id);
  if (error) return { ok: false, error: "Couldn’t save. Try again." };
  await refreshMatches(user.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

const details = z.object({ basics: basicsSchema, background: backgroundSchema, links: linksSchema });

export async function saveDetails(input: z.input<typeof details>): Promise<ActionResult> {
  const parsed = details.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const { basics, background, links } = parsed.data;
  const result = await updateProfile({
    full_name: basics.fullName,
    headline: basics.headline,
    experience_years: basics.experienceYears,
    internship_months: basics.internshipMonths,
    background,
    links,
  });
  if (result.ok) await markResumeReviewed({ ...basics, ...background });
  return result;
}

/** Once saved, the parsed values are no longer proposed. */
async function markResumeReviewed(saved: Record<string, unknown>) {
  const supabase = await createClient();
  // RLS limits this to the signed-in user's own row.
  const { data } = await supabase.from("resumes").select("id, parsed").eq("is_active", true).maybeSingle();
  const stored = storedResumeSchema.safeParse(data?.parsed);
  if (!data || !stored.success || stored.data.reviewed) return;
  const user = await requireUser();
  trackServer(user.id, "resume_parse_corrected", { fields_changed_count: fieldsChanged(stored.data.fields, saved) });
  await supabase.from("resumes").update({ parsed: { ...stored.data, reviewed: true } }).eq("id", data.id);
}

export async function saveTalent(input: z.input<typeof talentSchema>): Promise<ActionResult> {
  const parsed = talentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  return updateProfile({ talent: parsed.data });
}

export async function saveTimezone(timezone: string): Promise<ActionResult> {
  if (!Intl.supportedValuesOf("timeZone").concat("Asia/Kolkata", "UTC").includes(timezone)) {
    return { ok: false, error: "Choose a timezone from the list." };
  }
  return updateProfile({ timezone });
}

export async function uploadResume(form: FormData): Promise<ActionResult> {
  const file = form.get("resume");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a PDF." };
  if (file.size > MAX_RESUME_BYTES) return { ok: false, error: "The PDF must be 5 MB or smaller." };
  // The declared type can be anything; the reader also checks the file's first bytes.
  if (file.type !== "application/pdf") return { ok: false, error: "That file isn’t a PDF." };

  const auth = await authorise("upload");
  if (!auth.ok) return auth;
  const { user } = auth;
  const { read, result } = await parseResumePdf(new Uint8Array(await file.arrayBuffer()));
  if (read.status === "rejected") return { ok: false, error: read.message };
  // An unreadable PDF is still kept for attaching; the user fills the form by hand.
  const parsed: StoredResume = storedResumeSchema.parse({
    fileName: file.name.slice(0, 120),
    status: result?.status ?? "unreadable",
    message: read.status === "unreadable" ? read.message : undefined,
    missed: result?.missed,
    fields: result && result.status !== "no_text" ? result.fields : undefined,
    unknownSkills: result ? unknownSkillTerms(result.skillEntries, [result.fields.fullName]) : [],
  });

  const supabase = await createClient();
  const path = `${user.id}/${crypto.randomUUID()}.pdf`;
  const upload = await supabase.storage.from("resumes").upload(path, file, {
    contentType: "application/pdf",
  });
  if (upload.error) return { ok: false, error: "Upload failed. Try again." };

  const previous = await supabase.from("resumes").select("id, storage_path").eq("user_id", user.id);

  // Only one resume may be active, so retire the old one first.
  await supabase.from("resumes").update({ is_active: false }).eq("user_id", user.id);
  const inserted = await supabase
    .from("resumes")
    .insert({ user_id: user.id, storage_path: path, parsed });
  if (inserted.error) {
    await supabase.storage.from("resumes").remove([path]);
    const last = previous.data?.at(-1);
    if (last) await supabase.from("resumes").update({ is_active: true }).eq("id", last.id);
    return { ok: false, error: "Upload failed. Try again." };
  }

  // Replacing means the old files go too.
  if (previous.data?.length) {
    await supabase.storage.from("resumes").remove(previous.data.map((r) => r.storage_path));
    await supabase.from("resumes").delete().in("id", previous.data.map((r) => r.id));
  }

  await logResumeMisses(parsed);
  trackServer(user.id, "resume_uploaded", {
    pages: "pages" in read && typeof read.pages === "number" ? read.pages : 0,
    parse_success: parsed.status !== "unreadable" && parsed.status !== "no_text",
    skills_count: parsed.fields?.skills?.length ?? 0,
    engine: "rules",
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Single unrecognised skill words only; the person's own name is excluded. */
async function logResumeMisses(resume: StoredResume) {
  const terms = resume.unknownSkills;
  if (!terms.length) return;
  const { error } = await createAdminClient().rpc("record_misses", { from_engine: "resume_parser", in_category: "skill", terms });
  if (error) logError("record_misses", { code: error.code });
}

export async function deleteAccount(confirmation: string): Promise<ActionResult> {
  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  if (confirmation.trim().toLowerCase() !== user.email.toLowerCase()) {
    return { ok: false, error: "Type your email address to confirm." };
  }

  const admin = createAdminClient();
  const files = await admin.storage.from("resumes").list(user.id, { limit: 100 });
  if (files.error) return { ok: false, error: "Couldn’t delete your account. Try again." };
  if (files.data.length) {
    const removed = await admin.storage
      .from("resumes")
      .remove(files.data.map((f) => `${user.id}/${f.name}`));
    if (removed.error) return { ok: false, error: "Couldn’t delete your files. Try again." };
  }
  await revokeStoredToken(user.id);
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { ok: false, error: "Couldn’t delete your account. Try again." };

  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}

const TOURS = new Set(["app", ...[1, 2, 3, 4, 5, 6].map((n) => `onboarding-${n}`)]);

/** Remembers that this person has finished or skipped a tour, so it doesn't open by itself again. */
export async function markTourSeen(id: string): Promise<ActionResult> {
  if (!TOURS.has(id)) return { ok: false, error: "Unknown tour." };
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("tours_seen").eq("id", user.id).single();
  const seen = data?.tours_seen ?? [];
  if (seen.includes(id)) return { ok: true };
  const { error } = await supabase.from("profiles").update({ tours_seen: [...seen, id] }).eq("id", user.id);
  return error ? { ok: false, error: "Couldn’t save." } : { ok: true };
}

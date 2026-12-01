"use server";

import { getProfile } from "@/lib/data/shell";
import { getTemplatesView } from "@/lib/data/templates";
import { gmailConfig } from "@/lib/gmail/config";
import { logError } from "@/lib/log";
import { authorise } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import { writeEmail } from "@/lib/rules/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { accessToken, GmailError, sendMessage } from "@/supabase/functions/_shared/gmail/api";
import { decryptToken } from "@/supabase/functions/_shared/gmail/crypto";
import { buildMime, toRaw, type Attachment } from "@/supabase/functions/_shared/gmail/mime";

/**
 * Sends the saved referral template, filled with sample values, to the user's own
 * connected address and nowhere else. The only mail the website itself sends.
 */
export async function sendTestEmail(): Promise<ActionResult> {
  const auth = await authorise("testEmail");
  if (!auth.ok) return auth;
  const { user } = auth;
  const config = gmailConfig();
  if (!config) return { ok: false, error: "Gmail isn’t set up on this server." };

  const admin = createAdminClient();
  const account = await admin
    .from("connected_accounts")
    .select("email, status, refresh_token_encrypted")
    .eq("user_id", user.id)
    .eq("provider", "google")
    .maybeSingle();
  const to = account.data?.email;
  if (!to || account.data?.status !== "active" || !account.data.refresh_token_encrypted) {
    return { ok: false, error: "Connect Gmail first, under Connected Accounts." };
  }

  const profile = await getProfile();
  const { initial, sample } = await getTemplatesView(profile);
  const written = writeEmail({
    template: initial.referral,
    values: sample,
    contact: { fullName: sample.employee_name, title: "" },
    seed: "test",
    position: 0,
  });
  if (written.status === "blocked") return { ok: false, error: `Fix your template first: ${written.blockedBy.join(", ")}.` };

  try {
    let attachment: Attachment | undefined;
    if (initial.referral.attachResume) {
      const resume = await admin.from("resumes").select("storage_path, parsed").eq("user_id", user.id).eq("is_active", true).maybeSingle();
      if (resume.data) {
        const file = await admin.storage.from("resumes").download(resume.data.storage_path);
        if (file.error) return { ok: false, error: "Your resume couldn’t be read to attach it." };
        const name = (resume.data.parsed as { fileName?: string } | null)?.fileName ?? "resume.pdf";
        attachment = { filename: name, contentType: "application/pdf", bytes: new Uint8Array(await file.data.arrayBuffer()) };
      }
    }
    const token = await accessToken(config, await decryptToken(account.data.refresh_token_encrypted, config.tokenKey, user.id));
    const mime = buildMime({
      from: { name: profile.full_name, email: to },
      to,
      subject: `[Test] ${written.subject}`,
      body: written.body,
      attachment,
    });
    await sendMessage(token, toRaw(mime), null);
    return { ok: true };
  } catch (error) {
    if (error instanceof GmailError && error.kind === "auth") {
      await admin.from("connected_accounts").update({ status: "expired" }).eq("user_id", user.id).eq("provider", "google");
      return { ok: false, error: `${error.message.replace(/.$/, "")}. Reconnect under Connected Accounts.` };
    }
    logError("test_email", { reason: error instanceof Error ? error.message : "unknown" });
    return { ok: false, error: error instanceof GmailError ? error.message : "The test email couldn’t be sent." };
  }
}

/** The few Google endpoints Vouch uses. Errors never contain tokens. */
import { list, obj, str } from "../sources/read.ts";

export const GMAIL_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.readonly",
];

export class GmailError extends Error {
  /** "auth": reconnect needed. "limit": Google asks us to stop. "unknown": it may have been sent. */
  readonly kind: "auth" | "limit" | "rejected" | "unknown";

  constructor(kind: GmailError["kind"], message: string) {
    super(message);
    this.kind = kind;
  }
}

export type OAuthClient = { clientId: string; clientSecret: string; redirectUri: string };

export function consentUrl(client: OAuthClient, state: string, loginHint?: string): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: client.redirectUri,
    response_type: "code",
    scope: GMAIL_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
    ...(loginHint ? { login_hint: loginHint } : {}),
  }).toString();
  return url.toString();
}

async function tokenRequest(body: Record<string, string>, doFetch: typeof fetch) {
  const response = await doFetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const data = obj(await response.json().catch(() => ({})));
  if (!response.ok) {
    throw new GmailError(str(data.error) === "invalid_grant" ? "auth" : "rejected", `Google refused the sign-in (${response.status})`);
  }
  return data;
}

export async function exchangeCode(client: OAuthClient, code: string, doFetch: typeof fetch = fetch) {
  const data = await tokenRequest(
    { code, client_id: client.clientId, client_secret: client.clientSecret, redirect_uri: client.redirectUri, grant_type: "authorization_code" },
    doFetch,
  );
  const idToken = str(data.id_token).split(".")[1] ?? "";
  let email = "";
  try {
    email = str(obj(JSON.parse(atob(idToken.replace(/-/g, "+").replace(/_/g, "/")))).email);
  } catch {
    email = "";
  }
  return { refreshToken: str(data.refresh_token), scopes: str(data.scope).split(" ").filter(Boolean), email: email.toLowerCase() };
}

export async function accessToken(client: Pick<OAuthClient, "clientId" | "clientSecret">, refreshToken: string, doFetch: typeof fetch = fetch) {
  const data = await tokenRequest(
    { client_id: client.clientId, client_secret: client.clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" },
    doFetch,
  );
  return str(data.access_token);
}

export async function sendMessage(token: string, raw: string, threadId: string | null, doFetch: typeof fetch = fetch) {
  let response: Response;
  try {
    response = await doFetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(threadId ? { raw, threadId } : { raw }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    // The request may have reached Google. Retrying could send it twice.
    throw new GmailError("unknown", "Gmail did not answer, so the email may or may not have been sent");
  }
  if (response.status === 401) throw new GmailError("auth", "Gmail access has expired");
  if (response.status === 429 || response.status === 403) throw new GmailError("limit", "Gmail refused: sending limit or policy");
  if (response.status >= 500) throw new GmailError("unknown", "Gmail failed, so the email may or may not have been sent");
  if (!response.ok) throw new GmailError("rejected", `Gmail rejected the email (${response.status})`);
  const data = obj(await response.json().catch(() => ({})));
  return { messageId: str(data.id), threadId: str(data.threadId) };
}

/** One thread with its messages; empty when it has been deleted. */
export async function getThread(token: string, threadId: string, doFetch: typeof fetch = fetch): Promise<unknown[]> {
  const response = await doFetch(`https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(threadId)}?format=full`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 404) return [];
  if (response.status === 401) throw new GmailError("auth", "Gmail access has expired");
  if (response.status === 429 || response.status === 403) throw new GmailError("limit", "Gmail refused to be read for now");
  if (!response.ok) throw new GmailError("unknown", `Gmail could not be read (${response.status})`);
  return list(obj(await response.json()).messages);
}

/** The Message-ID header of a message, so a follow-up threads for the recipient too. "" if unknown. */
export async function getMessageId(token: string, id: string, doFetch: typeof fetch = fetch): Promise<string> {
  try {
    const response = await doFetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=Message-ID`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return "";
    const headers = list(obj(obj(await response.json()).payload).headers);
    return str(obj(headers.find((h) => str(obj(h).name).toLowerCase() === "message-id")).value);
  } catch {
    return "";
  }
}

export async function revoke(refreshToken: string, doFetch: typeof fetch = fetch): Promise<void> {
  await doFetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refreshToken)}`, {
    method: "POST",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
}

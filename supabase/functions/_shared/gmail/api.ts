/** The few Google endpoints Vouch uses. Errors never contain tokens. */
import { list, obj, str } from "../sources/read.ts";

export const GMAIL_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/gmail.send",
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

/** Google says why it refused in a short code. Only that code is ever repeated. */
function refusal(body: unknown): GmailError {
  const error = obj(obj(body).error);
  const codes = [...list(error.errors), ...list(error.details)].map((item) => str(obj(item).reason)).filter(Boolean);
  const has = (...wanted: string[]) => codes.some((code) => wanted.includes(code));
  if (has("accessNotConfigured", "SERVICE_DISABLED")) {
    return new GmailError("limit", "The Gmail API is switched off in the Google Cloud project. Enable it, wait a few minutes and try again.");
  }
  if (has("insufficientPermissions", "ACCESS_TOKEN_SCOPE_INSUFFICIENT")) {
    return new GmailError("auth", "Vouch wasn’t allowed to send. Disconnect Gmail, connect again and allow sending.");
  }
  if (has("rateLimitExceeded", "userRateLimitExceeded", "dailyLimitExceeded", "RATE_LIMIT_EXCEEDED")) {
    return new GmailError("limit", "Gmail’s sending limit was reached. Try again later.");
  }
  const code = codes[0]?.replace(/[^A-Za-z_]/g, "").slice(0, 60);
  return new GmailError("limit", `Gmail refused to send${code ? ` (${code})` : ""}.`);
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
  if (response.status === 429) throw new GmailError("limit", "Gmail’s sending limit was reached. Try again later.");
  if (response.status === 403) throw refusal(await response.json().catch(() => ({})));
  if (response.status >= 500) throw new GmailError("unknown", "Gmail failed, so the email may or may not have been sent");
  if (!response.ok) throw new GmailError("rejected", `Gmail rejected the email (${response.status})`);
  const data = obj(await response.json().catch(() => ({})));
  return { messageId: str(data.id), threadId: str(data.threadId) };
}

export async function revoke(refreshToken: string, doFetch: typeof fetch = fetch): Promise<void> {
  await doFetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refreshToken)}`, {
    method: "POST",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
}

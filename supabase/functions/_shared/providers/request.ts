/** One JSON request to a paid API: a timeout, and errors that can't leak the key. */
import { ProviderError } from "./types.ts";

const TIMEOUT_MS = 15_000;

export async function getJson(
  provider: string,
  url: URL,
  headers: Record<string, string>,
  doFetch: typeof fetch,
): Promise<unknown> {
  let response: Response;
  try {
    response = await doFetch(url.toString(), { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new ProviderError(`${provider} did not answer`, true);
  }
  if (response.status === 401 || response.status === 403) {
    throw new ProviderError(`${provider} rejected the API key`, false);
  }
  if (response.status === 429) throw new ProviderError(`${provider} limit reached`, true);
  if (!response.ok) throw new ProviderError(`${provider} failed (${response.status})`, response.status >= 500);
  try {
    return await response.json();
  } catch {
    throw new ProviderError(`${provider} sent an unreadable answer`, true);
  }
}

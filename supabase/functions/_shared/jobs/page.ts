/**
 * Page checks for the worker, which only rechecks URLs an aggregator gave us.
 * Pasted links go through lib/jobs/fetch-page.ts, which also guards the network.
 * The shared client already respects robots.txt.
 */
import { HttpError } from "../ingest/http.ts";
import type { Http } from "../sources/types.ts";
import type { PageCheck } from "./verify.ts";

export function pageViaHttp(http: Http): (url: string) => Promise<PageCheck> {
  return async (url) => {
    try {
      return { kind: "ok", html: await http.text(url), url };
    } catch (error) {
      const missing = error instanceof HttpError && (error.status === 404 || error.status === 410);
      return { kind: missing ? "gone" : "unknown" };
    }
  };
}

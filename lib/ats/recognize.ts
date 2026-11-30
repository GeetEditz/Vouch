/** Which job board a link belongs to, for discovering new boards. */

export type Recognised = { provider: "greenhouse" | "lever" | "ashby" | "recruitee" | "keka" | "zoho" | "freshteam"; board: string; region: string };

const SLUG = /^[a-z0-9][a-z0-9_.-]*$/;

export function recognise(raw: string): Recognised | null {
  let url: URL;
  try {
    url = new URL(raw.includes("://") ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const first = (url.pathname.split("/").filter(Boolean)[0] ?? "").toLowerCase();
  const found = (provider: Recognised["provider"], board: string, region = ""): Recognised | null =>
    SLUG.test(board) && !["embed", "jobs", "careers", "api", "www"].includes(board) ? { provider, board, region } : null;

  if (host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io") {
    return found("greenhouse", first === "embed" ? (url.searchParams.get("for") ?? "").toLowerCase() : first);
  }
  if (host === "jobs.lever.co") return found("lever", first);
  if (host === "jobs.eu.lever.co") return found("lever", first, "eu");
  if (host === "jobs.ashbyhq.com") return found("ashby", first);

  const sub = (suffix: string) => (host.endsWith(suffix) ? host.slice(0, -suffix.length) : "");
  if (sub(".recruitee.com")) return found("recruitee", sub(".recruitee.com"));
  if (sub(".keka.com")) return found("keka", sub(".keka.com"));
  if (sub(".freshteam.com")) return found("freshteam", sub(".freshteam.com"));
  // Zoho's board id is the whole host, since the domain varies by region.
  if (/^[a-z0-9-]+\.zohorecruit\.(com|in|eu)$/.test(host)) return found("zoho", host);
  return null;
}

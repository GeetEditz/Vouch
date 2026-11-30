/** A link to one job on a known board: which board, and which job when the URL says. */
import { recognise, type Recognised } from "../ats/recognize.ts";

export type AtsLink = Recognised & { externalId: string | null };

export function parseAtsLink(raw: string): AtsLink | null {
  const board = recognise(raw);
  if (!board) return null;
  const url = new URL(raw.includes("://") ? raw : `https://${raw}`);
  const parts = url.pathname.split("/").filter(Boolean);
  const after = (marker: string) => parts[parts.indexOf(marker) + 1] ?? "";
  const scoped = (id: string) => (id ? `${board.board}:${id}` : "");

  let id = "";
  switch (board.provider) {
    case "greenhouse":
      id = url.searchParams.get("token") ?? (parts.includes("jobs") ? after("jobs") : "");
      break;
    case "lever":
    case "ashby":
      id = /^[0-9a-f-]{36}$/i.test(parts[1] ?? "") ? parts[1]! : "";
      break;
    case "keka":
      id = parts.includes("jobdetails") ? scoped(after("jobdetails")) : "";
      break;
    case "zoho":
      id = parts.includes("Careers") ? scoped(after("Careers")) : "";
      break;
    default:
      // Recruitee and Freshteam URLs carry slugs; the listing is matched by URL.
      id = "";
  }
  return { ...board, externalId: id || null };
}

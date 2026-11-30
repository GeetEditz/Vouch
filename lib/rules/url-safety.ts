/**
 * Checks for URLs a user pastes and the server then fetches (cases U1–U9).
 * `assertPublicUrl` is pure; the fetcher must also run `isPrivateAddress` on every
 * resolved address and re-check each redirect.
 */

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string };

const TRACKING = /^(utm_|gh_src$|lever-source|lever-origin|fbclid$|gclid$|ref$|source$|src$)/i;

function ipv4Parts(host: string): number[] | null {
  const parts = host.split(".");
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)) return null;
  return parts.map(Number);
}

/** Loopback, private, link-local, carrier-grade NAT, multicast and reserved ranges. */
export function isPrivateAddress(address: string): boolean {
  const host = address.toLowerCase().replace(/^\[|\]$/g, "");
  const v4 = ipv4Parts(host);
  if (v4) {
    const [a, b] = v4 as [number, number, number, number];
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || b === 0)) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  if (!host.includes(":")) return false;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(host);
  if (mapped) return isPrivateAddress(mapped[1]!);
  // Anything starting "::" is unspecified, loopback or an embedded IPv4 form.
  return host.startsWith("::") || /^(fc|fd|fe8|fe9|fea|feb|ff|64:ff9b)/.test(host);
}

export function assertPublicUrl(raw: string): UrlCheck {
  const fail = (reason: string): UrlCheck => ({ ok: false, reason });
  if (raw.length > 2000) return fail("That link is too long.");

  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return fail("That isn’t a link.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return fail("Use a link starting with https://");
  if (url.username || url.password) return fail("Links with a username or password aren’t allowed.");
  if (url.port && url.port !== "80" && url.port !== "443") return fail("That link isn’t a public web page.");

  // URL already normalises forms like http://2130706433 or 0x7f.1 to dotted IPv4.
  const host = url.hostname.replace(/\.$/, "");
  const local = host === "localhost" || /\.(localhost|local|internal|lan|home|corp)$/.test(host);
  const bare = !host.includes(".") && !host.includes(":");
  if (local || bare || isPrivateAddress(host)) return fail("That link isn’t a public web page.");

  return { ok: true, url };
}

/** The same posting shared from different places should look the same. */
export function stripTracking(url: URL): string {
  const clean = new URL(url);
  for (const key of [...clean.searchParams.keys()]) if (TRACKING.test(key)) clean.searchParams.delete(key);
  clean.hash = "";
  return clean.toString();
}

/** Helpers for URL-synced filters. */

export type SearchParams = Record<string, string | string[] | undefined>;

export function param(params: SearchParams, key: string): string {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function pageNumber(value: string): number {
  const page = Number.parseInt(value, 10);
  return Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1;
}

/**
 * A search term goes into a PostgREST filter string, where commas, parentheses,
 * quotes and wildcards are syntax. Keep only characters that can't change its shape.
 */
export function searchTerm(value: string): string {
  return value
    .replace(/[^\p{L}\p{N} .+#&-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

/** The current query string with some keys changed; empty values are removed. */
export function withParams(
  current: URLSearchParams | string,
  changes: Record<string, string | null>,
): string {
  const next = new URLSearchParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === "") next.delete(key);
    else next.set(key, value);
  }
  const query = next.toString();
  return query ? `?${query}` : "";
}

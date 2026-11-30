/**
 * The one place errors are written. Structured so a log drain can parse it.
 * Pass codes and ids, never email addresses, tokens or message bodies.
 */
export function logError(event: string, details: Record<string, string | number | undefined> = {}) {
  console.error(JSON.stringify({ level: "error", event, ...details }));
}

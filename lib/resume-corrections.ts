/** How many of the values read from a resume the user changed before saving. A count only. */
export function fieldsChanged(read: Record<string, unknown> | undefined, saved: Record<string, unknown>): number {
  if (!read) return 0;
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? "") === JSON.stringify(b ?? "");
  return Object.keys(saved).filter((key) => key in read && !same(read[key], saved[key])).length;
}

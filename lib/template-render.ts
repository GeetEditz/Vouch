import { TEMPLATE_VARIABLES, type TemplateVariable } from "@/lib/templates";

const VARIABLE = /\{\{\s*([^{}]*?)\s*\}\}/g;
const SPINTAX = /\{([^{}]*\|[^{}]*)\}/g;

const known = new Set<string>(TEMPLATE_VARIABLES);

export function unknownVariables(text: string): string[] {
  const unknown = new Set<string>();
  for (const [, name] of text.matchAll(VARIABLE)) {
    if (!known.has(name!)) unknown.add(name!);
  }
  return [...unknown];
}

/** `{Hi|Hello}` picks one option. `pick` makes the choice testable. */
export function spin(text: string, pick: (count: number) => number): string {
  // Variables use double braces, so protect them from the single-brace pattern.
  return text.replace(SPINTAX, (match, options: string, offset: number, whole: string) => {
    if (whole[offset - 1] === "{") return match;
    const choices = options.split("|");
    return choices[pick(choices.length) % choices.length]!;
  });
}

/** Unknown variables are left as written so they are noticed, not silently blanked. */
export function renderTemplate(
  text: string,
  values: Record<TemplateVariable, string>,
  pick: (count: number) => number = () => 0,
): string {
  return spin(text, pick).replace(VARIABLE, (match, name: string) =>
    known.has(name) ? values[name as TemplateVariable] : match,
  );
}

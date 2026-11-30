/** robots.txt matching (RFC 9309): our own group if present, else "*"; longest rule wins. */

type Rule = { allow: boolean; path: string };

function rulesFor(text: string, agent: string): Rule[] {
  const groups = new Map<string, Rule[]>();
  let names: string[] = [];
  let collecting = false;
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([a-z-]+)\s*:\s*([^#]*)/i.exec(line);
    if (!match) continue;
    const key = match[1]!.toLowerCase();
    const value = match[2]!.trim();
    if (key === "user-agent") {
      if (collecting) names = [];
      collecting = false;
      names.push(value.toLowerCase());
      for (const name of names) if (!groups.has(name)) groups.set(name, []);
    } else if (key === "allow" || key === "disallow") {
      collecting = true;
      // An empty Disallow allows everything, so it adds no rule.
      if (value) for (const name of names) groups.get(name)!.push({ allow: key === "allow", path: value });
    }
  }
  return groups.get(agent.toLowerCase()) ?? groups.get("*") ?? [];
}

function matches(path: string, pattern: string): boolean {
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`).test(path);
}

export function isAllowed(robotsTxt: string, path: string, agent = "VouchBot"): boolean {
  let best: Rule | null = null;
  for (const rule of rulesFor(robotsTxt, agent)) {
    if (!matches(path, rule.path)) continue;
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
  }
  return best?.allow ?? true;
}

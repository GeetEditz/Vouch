/**
 * Splits a posting's skills into what it requires and what is only nice to have,
 * when the posting says. null when it can't be told apart.
 */
import { findSkills } from "./skills.ts";

export type SkillSplit = { required: string[]; preferred: string[] };

const PREFERRED_HEADING = /\b(nice[\s-]to[\s-]have|good[\s-]to[\s-]have|preferred|bonus|brownie points|desirable|added advantage|extra credit|plus points|even better|it['’]?s a plus)\b/i;
const REQUIRED_HEADING = /\b(requirements?|required|must[\s-]haves?|qualifications?|what (you(['’]ll| will)? )?(need|bring)|what we(['’]re| are) looking for|who you are|you (have|should have|bring)|skills|what you know|your experience|eligibility)\b/i;
const OTHER_HEADING = /^(about|benefits|perks|why |what we offer|our |location|equal|how to apply|responsibilit|what you(['’]ll| will) do|the role|role overview)/i;
const PREFERRED_SENTENCE = /\b(is|would be|will be|are) (a |an )?(big |huge |strong |definite )?(plus|bonus|advantage|nice to have)\b|\b(nice|good) to have\b|\bpreferred but not (required|mandatory)\b/i;

/** A heading is a short line that isn't a sentence. */
const isHeading = (line: string) => line.length <= 80 && !/[.;,]$/.test(line) && line.split(/\s+/).length <= 10;

export function splitSkills(description: string): SkillSplit | null {
  const required: string[] = [];
  const preferred: string[] = [];
  let section: "required" | "preferred" | "other" = "other";

  for (const raw of description.split("\n")) {
    const line = raw.trim().replace(/^[-•*●▪◦·\d.)\s]+/, "").trim();
    if (!line) continue;
    if (isHeading(line)) {
      // "Preferred qualifications" is preferred, so that test comes first.
      if (PREFERRED_HEADING.test(line)) section = "preferred";
      else if (OTHER_HEADING.test(line)) section = "other";
      else if (REQUIRED_HEADING.test(line)) section = "required";
    }
    if (section === "preferred" || PREFERRED_SENTENCE.test(line)) preferred.push(line);
    else if (section === "required") required.push(line);
  }

  const names = (lines: string[]) => findSkills(lines.join("\n"), { listing: true }).map((s) => s.skill);
  const must = names(required);
  const nice = names(preferred).filter((skill) => !must.includes(skill));
  // One skill under "Requirements" is too little to call it the requirement list.
  if (must.length >= 2) return { required: must, preferred: nice };
  return nice.length ? { required: [], preferred: nice } : null;
}

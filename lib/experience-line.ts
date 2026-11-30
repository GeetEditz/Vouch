/**
 * The "who I am" phrase in emails. Built only from the profile, never says
 * "0 years", and never mentions "familiar with" skills.
 */
export type ExperienceFacts = {
  headline: string;
  /** Full-time years; null when unknown. */
  experienceYears: number | null;
  internshipMonths: number;
  work: { title: string; company: string }[];
  education: { degree: string; year: string }[];
};

const INTERNSHIP = /\b(intern|internship|trainee|apprentice)\b/i;
/** Words and initialisms that are read starting with a vowel sound. */
const AN = /^([aeio]|M\.|M[BCST]|MTech|SDE|SRE|ML\b)/;

const article = (noun: string) => (AN.test(noun) || /^[AEIO]/.test(noun) ? "an" : "a");

function list(items: string[]): string {
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function internshipPhrase(facts: ExperienceFacts): string {
  const companies = [
    ...new Set(facts.work.filter((w) => INTERNSHIP.test(w.title)).map((w) => w.company.trim()).filter(Boolean)),
  ].slice(0, 3);
  const months = `${facts.internshipMonths} ${facts.internshipMonths === 1 ? "month" : "months"}`;
  // The months cover every internship, so every company is named.
  return `with ${months} of internship experience${companies.length ? ` at ${list(companies)}` : ""}`;
}

function educationPhrase(education: ExperienceFacts["education"], now: Date): string | null {
  const latest = education
    .filter((e) => e.degree.trim())
    .sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0))[0];
  if (!latest) return null;
  const degree = latest.degree.trim();
  const year = Number(latest.year) || null;
  if (year !== null && year > now.getFullYear()) return `${article(degree)} ${degree} student`;
  // "Recent" only when the year shows it.
  if (year !== null && now.getFullYear() - year <= 1) return `a recent ${degree} graduate`;
  return `${article(degree)} ${degree} graduate`;
}

export function experienceLine(facts: ExperienceFacts, now: Date = new Date()): string {
  const headline = facts.headline.trim();
  const role = headline ? `${article(headline)} ${headline}` : null;
  const years = facts.experienceYears;

  if (years !== null && years >= 1) {
    const rounded = Number(years.toFixed(1));
    const phrase = `with ${rounded} ${rounded === 1 ? "year" : "years"} of experience`;
    return role ? `${role} ${phrase}` : phrase;
  }
  if (facts.internshipMonths > 0) return internshipPhrase(facts);
  // With experience unknown, calling someone a graduate would be a guess.
  const study = years === null ? null : educationPhrase(facts.education, now);
  return study ?? role ?? "interested in this role";
}

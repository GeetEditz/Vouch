/**
 * Stand-ins for local development. Every address ends in ".example", which can
 * never receive mail, so nothing made up can reach a real person.
 */
import { nameParts } from "./emails.ts";
import type { EmailFinder, PeopleFinder, Person } from "./types.ts";

const FIRST = ["Priya", "Rahul", "Neha", "Arjun", "Meera", "Karan", "Divya", "Vikram"];
const LAST = ["Iyer", "Verma", "Nair", "Shah", "Rao", "Menon", "Kapoor", "Das"];
const TITLES = ["Software Engineer", "Engineering Manager", "Senior Software Engineer", "Technical Recruiter", "Tech Lead", "Talent Partner"];

const seed = (text: string) => [...text].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 100_003, 7);

export const mockPeopleFinder: PeopleFinder = {
  name: "mock",
  async find({ company, limit }) {
    const start = seed(company);
    return Array.from({ length: Math.min(limit, 6) }, (_, i): Person => {
      const fullName = `${FIRST[(start + i) % FIRST.length]} ${LAST[(start + i * 3) % LAST.length]}`;
      const title = TITLES[(start + i) % TITLES.length]!;
      return { fullName, title, about: `${title} at ${company}`, linkedinUrl: null };
    });
  },
};

export const mockEmailFinder: EmailFinder = {
  name: "mock",
  async verify(email) {
    return email.startsWith("risky") ? "risky" : "verified";
  },
  async find(person, domain) {
    const name = nameParts(person.fullName);
    if (!name) return { email: null, status: "unknown", source: "mock" };
    const fake = `${domain.replace(/\.[a-z]+$/i, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "company"}.example`;
    // One in five is unverified, so that path is exercised too.
    const status = seed(person.fullName) % 5 === 0 ? "risky" : "verified";
    return { email: `${name.first}.${name.last}@${fake}`, status, source: "mock" };
  },
};

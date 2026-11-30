/** Section headings, lower case. Cases S1–S5. */
export type Section =
  | "experience"
  | "internship"
  | "skills"
  | "education"
  | "projects"
  | "certifications"
  | "other";

export const HEADINGS: Record<Section, string[]> = {
  experience: ["experience", "work experience", "professional experience", "employment history", "employment", "professional journey", "career", "career history", "work", "work history", "relevant experience"],
  internship: ["internships", "internship", "internship experience", "training", "industrial training"],
  skills: ["skills", "technical skills", "tech stack", "core competencies", "technologies", "tools", "tools and technologies", "key skills", "skill set", "technical proficiency"],
  education: ["education", "academics", "academic background", "qualifications", "educational qualifications", "academic qualifications"],
  projects: ["projects", "personal projects", "academic projects", "key projects"],
  certifications: ["certifications", "certificates", "courses", "licenses and certifications"],
  other: ["achievements", "accomplishments", "awards", "summary", "profile", "objective", "career objective", "professional summary", "about", "about me", "declaration", "languages", "interests", "hobbies", "publications", "extracurricular activities", "references", "contact", "personal details", "links", "strengths", "volunteering"],
};

export const ROLE_WORDS =
  /\b(engineer|developer|intern|analyst|manager|designer|consultant|lead|architect|associate|trainee|specialist|administrator|scientist|officer|executive|programmer|tester|founder|head|director|sde|freelancer?)\b/i;

export const DEGREE_WORDS =
  /\b([Bb]\.?\s?[Tt]ech|[Mm]\.?\s?[Tt]ech|B\.?E\.?|M\.?E\.?|BCA|MCA|[Bb]\.?\s?[Ss]c|[Mm]\.?\s?[Ss]c|[Bb]\.?\s?[Cc]om|BBA|MBA|[Pp]h\.?[Dd]|[Dd]iploma|DIPLOMA|[Bb]achelor|[Mm]aster|[Cc]lass\s+(X|XII|x|xii)|1[02]th|[Hh]igher [Ss]econdary|HSC|SSC|[Ss]enior [Ss]econdary)(?![A-Za-z])/;

export const NOT_A_NAME = /^(resume|curriculum vitae|cv|bio[\s-]?data|portfolio|profile)\b/i;
export const HONORIFIC = /^(mr|mrs|ms|miss|dr|prof|er|shri|smt)\.?\s+/i;

/** Hosts that are never a personal portfolio. */
export const NOT_PORTFOLIO = /(gmail|yahoo|outlook|hotmail|linkedin|github|leetcode|hackerrank|codechef|codeforces|coursera|udemy|nptel|credly|google|drive|youtube|npmjs|medium)\./i;

/** Phrases that mean the same kind of role. */
export const TITLE_GROUPS: { name: string; phrases: string[] }[] = [
  { name: "Full Stack", phrases: ["full stack", "fullstack", "full-stack", "mern", "mean"] },
  {
    name: "Frontend",
    phrases: ["frontend", "front end", "front-end", "ui developer", "ui engineer", "react developer", "react engineer", "angular developer", "vue developer", "web ui"],
  },
  {
    name: "Backend",
    phrases: ["backend", "back end", "back-end", "node developer", "node.js developer", "api developer", "server side", "java developer", "python developer", "golang developer"],
  },
  { name: "Mobile", phrases: ["android", "ios", "mobile", "flutter", "react native"] },
  { name: "Data Engineering", phrases: ["data engineer", "etl developer", "big data"] },
  { name: "Data Science", phrases: ["data scientist", "machine learning", "ml engineer", "ai engineer"] },
  { name: "Data Analysis", phrases: ["data analyst", "business analyst", "bi developer"] },
  { name: "DevOps", phrases: ["devops", "sre", "site reliability", "platform engineer", "infrastructure engineer", "cloud engineer"] },
  { name: "QA", phrases: ["qa", "quality assurance", "test engineer", "sdet", "automation tester", "tester"] },
  { name: "Security", phrases: ["security engineer", "cybersecurity", "application security"] },
];

/** Says "software" without saying which kind. */
export const GENERIC_TITLES = ["software engineer", "software developer", "software development engineer", "sde", "developer", "programmer", "web developer"];

/** Contains "developer" or "engineer" but isn't a software role. */
export const NON_ENGINEERING = ["sales", "business developer", "business development", "marketing", "recruit", "talent", "mechanical", "civil", "electrical", "real estate", "learning and development", "community developer"];

export const SENIOR_TITLE = /\b(lead|principal|staff|architect|manager|head|director|vp|vice president)\b/i;
export const LEVEL_THREE = /\b(sde[\s-]*(3|iii)|(engineer|developer)\s+(iii|3|iv|4)\b)/i;
export const SENIOR_WORD = /\b(senior|sr\.?)(?=\s|$)/i;
export const JUNIOR_TITLE = /\b(junior|jr\.?|intern(ship)?|trainee|apprentice|graduate)(?=\s|$|\))/i;
export const INTERN_TITLE = /\bintern(ship)?\b/i;

/** Noise recruiters add around a title. */
export const TITLE_NOISE: RegExp[] = [
  /\p{Extended_Pictographic}/gu,
  /\b(urgent(ly)?|immediate(ly)?|hiring( now| for)?|we are hiring|now hiring|opening( for)?|vacancy|apply now|walk[\s-]?in( drive)?)\b/gi,
  /\((?:[^)]*(?:immediate|joiner|remote|hybrid|wfh|years?|yrs?|location|contract)[^)]*)\)/gi,
  /\b(immediate joiners?( only)?|notice period[^|\-–]*)\b/gi,
  /\b[A-Z]{1,4}[-_]?\d{3,}\b/g,
  /!{1,}/g,
];
/** Managing people or a programme, not building. */
export const MANAGER_TITLE = /\b(manager|director|head|vp|vice president)\b/i;
/** Levels that expect many years even when the posting gives none. */
export const TOP_LEVEL_TITLE = /\b(principal|staff(?!\b.*member of technical)|architect)\b/i;
/** Engineering-adjacent work that isn't building software. Off-role unless asked for. */
export const NOT_DEVELOPMENT = /\b(test|tester|testing|qa|quality|sdet|support|customer success|growth|security|network|operations|sre|site reliability|analyst|designer|design engineer|scientist)\b/i;

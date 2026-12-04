/**
 * Default message templates. The signup trigger inserts the same text
 * (see the functions migration); a unit test keeps them identical.
 */
export const TEMPLATE_VARIABLES = [
  "employee_name",
  "employee_first_name",
  "job_title",
  "company_name",
  "job_link",
  "my_name",
  "my_headline",
  "experience_line",
] as const;
export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];

export const DEFAULT_TEMPLATES = {
  referral: {
    subject: "Referral request — {{job_title}} at {{company_name}}",
    body: "Hi {{employee_first_name}},\n\nI'm {{my_name}}, {{experience_line}}. I'm applying for {{job_title}} at {{company_name}} and was hoping you might refer me.\n\nJob link: {{job_link}}\n\nThanks,\n{{my_name}}",
  },
  followup: {
    subject: "Re: Referral request — {{job_title}} at {{company_name}}",
    body: "Hello {{employee_first_name}},\n\nI wanted to follow up on my last email regarding the {{job_title}} role. Please let me know your thoughts whenever convenient.\n\nThanks,\n{{my_name}}",
  },
} as const;

/**
 * Emails used to end with this line. It read as automated, so it is no longer
 * added, and drafts saved before the change lose it before they are sent.
 * A "stop" reply still suppresses the address.
 */
export const OPT_OUT_LINE =
  "If you'd rather not receive messages like this, just reply 'stop'.";

/** The body without the old opt-out line and the blank lines before it. */
export function withoutOptOut(body: string): string {
  const at = body.lastIndexOf(OPT_OUT_LINE);
  return at === -1 ? body : (body.slice(0, at) + body.slice(at + OPT_OUT_LINE.length)).trimEnd();
}

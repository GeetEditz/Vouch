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
  "my_experience_years",
] as const;
export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];

export const DEFAULT_TEMPLATES = {
  referral: {
    subject: "Referral request — {{job_title}} at {{company_name}}",
    body: "Hi {{employee_first_name}},\n\nI'm {{my_name}}, currently a {{my_headline}} with {{my_experience_years}} years of experience. I'm applying for {{job_title}} at {{company_name}} and was hoping you might refer me.\n\nJob link: {{job_link}}\n\nThanks,\n{{my_name}}",
  },
  followup: {
    subject: "Re: Referral request — {{job_title}} at {{company_name}}",
    body: "Hello {{employee_first_name}},\n\nI wanted to follow up on my last email regarding the {{job_title}} role. Please let me know your thoughts whenever convenient.\n\nThanks,\n{{my_name}}",
  },
} as const;

/** Appended to every outgoing email. */
export const OPT_OUT_LINE =
  "If you'd rather not receive messages like this, just reply 'stop'.";

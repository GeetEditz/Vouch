/** The guided tours: what to do on each screen, and what not to. Plain text only. */
export type TourStep = {
  /** A CSS selector for the part of the page to point at; none means a card in the middle. */
  target?: string;
  title: string;
  do: string;
  dont?: string;
};

const SAVE = '[data-tour="details"] button[type="submit"]';

/** One short tour for each of the six setup steps, in order. */
export const ONBOARDING_TOURS: TourStep[][] = [
  [
    {
      target: '[data-tour="resume"]',
      title: "Upload your resume",
      do: "Upload a PDF of up to 5 MB. A PDF saved from Word or Google Docs reads best.",
      dont: "Don’t upload a photo, a scan or a Word file. We can’t read those.",
    },
    {
      target: '[data-tour="details"]',
      title: "Check what we filled in",
      do: "Read your name, headline, years of experience, skills, jobs and education. Fix anything that looks wrong.",
      dont: "Don’t skip this. Your emails are written from these details.",
    },
    {
      target: SAVE,
      title: "Save, then continue",
      do: "Press Save, then Continue at the bottom of the page.",
      dont: "Don’t press Continue first. Changes you haven’t saved are lost.",
    },
  ],
  [
    {
      target: '[data-tour="preferences"]',
      title: "Say what you’re after",
      do: "Check the roles and cities we suggested from your resume. Change them if they’re off, then press Save.",
      dont: "Don’t add every city. A short list gives better matches.",
    },
    {
      target: '[data-tour="blocked"]',
      title: "Companies to avoid",
      do: "Add your current employer, and anyone you don’t want to contact.",
      dont: "Don’t skip this if you have a job. Vouch could otherwise write to your own colleagues.",
    },
  ],
  [
    {
      target: '[data-tour="talent"]',
      title: "Optional details",
      do: "Check your phone number and city. Add a notice period or pay only if you’re happy to share it.",
      dont: "Don’t type anything you want kept private. The agent only shares what you fill in here.",
    },
  ],
  [
    {
      target: '[data-tour="gmail"]',
      title: "Connect your Gmail",
      do: "Connect the Gmail account you want replies in, and allow it to send.",
      dont: "Don’t connect an account you don’t check. Replies from recruiters go to it.",
    },
  ],
  [
    {
      target: '[data-tour="templates"]',
      title: "Make it sound like you",
      do: "Read the sample email, then edit the wording so it sounds like you.",
      dont: "Don’t delete the {{ }} words. They fill in the person’s name and the job.",
    },
  ],
  [
    {
      target: '[data-tour="start"]',
      title: "Choose who picks the jobs",
      do: "Pick “I’ll pick jobs” to choose each job yourself, or Autopilot to have drafts waiting every morning. Then press Finish setup.",
      dont: "Don’t worry about a mistake. Nothing is emailed until you approve it, and you can switch later in Configure.",
    },
  ],
];

/** The first look around the app, shown once after setup. */
export const APP_TOUR: TourStep[] = [
  {
    title: "Welcome to Vouch",
    do: "Here is how you get your first referral: pick a job, let Vouch find people there, check the draft, and approve it.",
    dont: "Don’t worry about breaking anything. Nothing is sent until you approve it.",
  },
  {
    target: 'nav a[href="/jobs"]',
    title: "1. Pick a job",
    do: "Open Jobs, tick the ones you like and press Run agent. The newest jobs come first.",
    dont: "Don’t run a company you’ve already contacted. Those are marked as already run.",
  },
  {
    target: 'nav a[href="/activity"]',
    title: "2. Check and approve",
    do: "Open Activity to see each run. Read every draft, then press Approve to send it from your Gmail.",
    dont: "Don’t expect an email to go out before you approve it. Nothing is sent on its own.",
  },
  {
    target: 'nav a[href="/dashboard"]',
    title: "3. Come back to Today",
    do: "Today shows what needs you: drafts waiting, follow-ups due and replies.",
  },
  {
    target: 'nav a[href="/configure"]',
    title: "Change how it works",
    do: "Configure holds your roles, cities, Gmail, email wording and daily limits.",
    dont: "Don’t raise the daily limit too fast. A newly connected Gmail starts with a lower daily cap.",
  },
  {
    target: 'nav a[href="/profile"]',
    title: "Keep your profile current",
    do: "Upload a new resume here whenever it changes, then check the details and Save.",
  },
];

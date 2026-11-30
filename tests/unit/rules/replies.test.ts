/** Reading replies and writing auto-replies. Cases: docs/rules/*-cases.md. */
import { describe, expect, it } from "vitest";

import { compose, type ComposeInput } from "@/lib/rules/auto-reply";
import { classify, ownWords, type Incoming } from "@/lib/rules/classify";
import { DEFAULT_SNIPPETS, autoReplySchema } from "@/lib/settings";

const NOW = new Date("2026-11-30T06:00:00Z");
const CONTEXT = { contactEmail: "priya@northwind.example", companyDomain: "northwind.example" };
const message = (text: string, over: Partial<Incoming> = {}): Incoming => ({
  from: CONTEXT.contactEmail,
  subject: "Re: Referral for Software Engineer",
  text,
  attachments: 0,
  ...over,
});
const read = (text: string, over: Partial<Incoming> = {}) => classify(message(text, over), CONTEXT, NOW);

/** [reply, categories] — each understood fully enough to answer. */
const CLEAR: [string, string][] = [
  ["Can you share your resume?", "resume"],
  ["Please send your CV.", "resume"],
  ["Kindly share your updated resume", "resume"],
  ["Could you send me your resum?", "resume"],
  ["Share your reusme please", "resume"],
  ["Can you forward your curriculum vitae?", "resume"],
  ["Please share your updated profile.", "resume"],
  ["Hi,\nCan you send across your resume?", "resume"],
  ["Send your CV.", "resume"],
  ["Mind sharing your resume?", "resume"],
  ["What is your notice period?", "talent_details"],
  ["Notice period?", "talent_details"],
  ["What's your notic period?", "talent_details"],
  ["What is your current CTC?", "talent_details"],
  ["What are your salary expectations?", "talent_details"],
  ["CTC?", "talent_details"],
  ["What is your expected salary?", "talent_details"],
  ["Please share current and expected CTC.", "talent_details"],
  ["How soon can you join?", "talent_details"],
  ["When can you join?", "talent_details"],
  ["Are you open to relocation?", "talent_details"],
  ["Where are you based?", "talent_details"],
  ["What is your current location?", "talent_details"],
  ["Are you fine with work from office?", "talent_details"],
  ["Can you share your phone number?", "talent_details"],
  ["Please share your mobile no.", "talent_details"],
  ["What is your LPA expectation?", "talent_details"],
  ["How did you get my email?", "email_source"],
  ["Where did you find my email address?", "email_source"],
  ["Who gave you my contact?", "email_source"],
  ["How do you have my email?", "email_source"],
  ["Please apply through the careers portal.", "application_next_step"],
  ["Apply via this link: https://northwind.example/jobs/1", "application_next_step"],
  ["Please fill out the form and let me know.", "application_next_step"],
  ["Could you submit your application on our job portal?", "application_next_step"],
  ["Please register on our careers page.", "application_next_step"],
  ["Can you apply using this referral link?", "application_next_step"],
  ["What is the job ID?", "job_details"],
  ["Which role are you interested in?", "job_details"],
  ["Can you share the job link?", "job_details"],
  ["Please send the requisition ID.", "job_details"],
  ["Could you share the link to the position?", "job_details"],
  ["Which opening is this?", "job_details"],
  ["Share the req id please", "job_details"],
  ["Can we connect on LinkedIn?", "connect_further"],
  ["Can you hop on a quick call?", "connect_further"],
  ["Would you like to meet?", "connect_further"],
  ["Are you still interested?", "confirmations"],
  ["Please confirm.", "confirmations"],
  ["Are you looking for a change?", "confirmations"],
  ["Did you receive my message?", "confirmations"],
  ["Please complete the HackerRank assessment.", "assessments"],
  ["Please take the coding test on HackerEarth.", "assessments"],
  ["Kindly complete the take-home assignment.", "assessments"],
  ["Please finish the online round.", "assessments"],
  ["Can you share your resume and notice period?", "talent_details,resume"],
  ["Please share your resume.\nWhat is your current CTC?", "talent_details,resume"],
  ["- Resume please\n- What is the job ID?", "resume,job_details"],
  ["Are you still interested? Please share your CV.", "confirmations,resume"],
  ["Sure, I'll refer. What's your notice period?", "talent_details"],
  ["Happy to help. Can you send your resume?", "resume"],
  ["No need to send your resume. What is your notice period?", "talent_details"],
  ["I already have your CV. Can we connect on LinkedIn?", "connect_further"],
  ["Resume not required. Are you still interested?", "confirmations"],
];

const POSITIVE = [
  "I've referred you.",
  "I have referred you internally, all the best!",
  "Referred. You'll hear from HR soon.",
  "Sure, I'll refer you.",
  "I will refer you today.",
  "Happy to refer!",
  "Glad to help.",
  "Happy to share your profile with the team.",
  "I've shared your profile with the hiring manager.",
  "Forwarded your resume to the recruiter.",
  "I forwarded it to our TA team.",
  "I submitted your details.",
  "Your profile is shortlisted.",
  "Here's the referral link: https://northwind.example/r/1",
  "Let's schedule a call this week.",
  "We can set up an interview.",
  "Maine refer kar diya hai.",
  "I can refer you for this one.",
];

const NEGATIVE = [
  "Sorry, the position has been filled.",
  "The role is closed now.",
  "This opening is on hold.",
  "Unfortunately we can't move forward.",
  "We are not hiring at the moment.",
  "We're no longer hiring for this team.",
  "There is a hiring freeze here.",
  "No openings right now.",
  "No vacancies currently, sorry.",
  "No positions for freshers.",
  "I can't refer people I haven't worked with.",
  "I cannot help with this.",
  "I'm unable to refer external candidates.",
  "I won't be able to refer you.",
  "We are not allowed to refer people outside our network.",
  "Sorry, I can't.",
  "The requirement was closed last week.",
  "We have decided not to proceed.",
];

const STOP = [
  "Stop",
  "STOP.",
  "Please stop.",
  "Stop emailing me.",
  "Stop sending these mails",
  "Unsubscribe",
  "Please unsubscribe me from this.",
  "Remove me from your list.",
  "Do not contact me again.",
  "Don't email me.",
  "dont message me",
  "Never write to me again.",
  "I'm not interested.",
  "Not interested, thanks.",
  "mat bhejo ye sab",
];

const NOT_STOP = ["I work non-stop these days.", "The office is next to the bus stop.", "I'll stop by your desk tomorrow."];

/** Anything here must reach the user rather than be answered. */
const NEEDS_YOU = [
  "Sure",
  "Done",
  "👍",
  "Ok will see",
  "Maybe, let me check.",
  "Not sure about this one.",
  "What do you know about our product?",
  "Why do you want to join us?",
  "How many years of Java do you have?",
  "Can you share your resume? Also why are you leaving?",
  "bhai resume bhejo",
  "resume share karo yaar",
  "yeah right, good luck with that",
  "Unfortunately the position is closed, but I'll refer you for another one.",
  "Interesting.",
  "Let me get back to you.",
  "Call me.",
  "Who is this?",
  "",
];

const SCAMS = [
  "Pay a registration fee of Rs 2000 to continue.",
  "A refundable security deposit is required.",
  "There is a training fee before joining.",
  "You need to pay before the interview.",
  "Kindly pay Rs. 500 for processing.",
  "Payment is required to confirm your slot.",
  "Share your Aadhaar and PAN card for verification.",
  "Send your bank details to receive the offer.",
  "We need your account number and IFSC.",
  "Please share the OTP you received.",
  "Tell me the OTP now.",
  "Message me on WhatsApp only.",
  "Reply only on WhatsApp.",
  "Join our Telegram channel for the offer.",
  "Fill this: https://bit.ly/3abcd",
  "Offer here https://tinyurl.com/xyz",
];

describe("reading replies", () => {
  it.each(CLEAR)("understands %j", (text, categories) => {
    const seen = read(text);
    expect([seen.kind, seen.categories.join(), seen.confidence]).toEqual(["reply", categories, 1]);
    expect(seen.needsYou).toBe(false);
  });

  it.each(POSITIVE)("is positive about %j", (text) => expect(read(text).sentiment).toBe("positive"));
  it.each(NEGATIVE)("is negative about %j", (text) => expect(read(text)).toMatchObject({ sentiment: "negative", categories: [] }));
  it.each(STOP)("stops on %j", (text) => expect(read(text)).toMatchObject({ sentiment: "stop", categories: [], confidence: 1 }));
  it.each(NOT_STOP)("does not stop on %j", (text) => expect(read(text).sentiment).not.toBe("stop"));
  it.each(NEEDS_YOU)("asks the user about %j", (text) => {
    const seen = read(text);
    expect(seen.confidence).toBeLessThan(0.75);
    expect(seen.needsYou).toBe(true);
  });
  it.each(SCAMS)("flags %j", (text) => {
    const seen = read(text);
    expect(seen).toMatchObject({ kind: "suspicious", categories: [], needsYou: true });
    expect(seen.scamReasons.length).toBeGreaterThan(0);
  });

  it("has at least 150 sample replies", () => {
    expect(CLEAR.length + POSITIVE.length + NEGATIVE.length + STOP.length + NOT_STOP.length + NEEDS_YOU.length + SCAMS.length).toBeGreaterThanOrEqual(150);
  });

  it("names only the details asked for", () => {
    expect(read("What is your notice period?").fields).toEqual(["notice_period"]);
    expect(read("CTC?").fields).toEqual(["current_ctc", "expected_ctc"]);
    expect(read("What are your salary expectations?").fields).toEqual(["expected_ctc"]);
    expect(read("Please share your phone number.").fields).toEqual(["phone"]);
  });

  it("flags urgent mail from outside the company, but not from the person we wrote to", () => {
    const urgent = "Urgent: reply today itself with your resume.";
    expect(read(urgent, { from: "hr@other.example" }).kind).toBe("suspicious");
    expect(read(urgent, { from: "hr@jobs.northwind.example" }).kind).toBe("reply");
    expect(read(urgent).kind).toBe("reply");
    expect(classify(message(urgent, { from: "a@b.example" }), { ...CONTEXT, companyDomain: null }, NOW).kind).toBe("reply");
  });

  it("sends a different address to the user, whatever it says", () => {
    for (const text of ["Please share your resume.", "No openings right now."]) {
      expect(read(text, { from: "priya.s@gmail.example" })).toMatchObject({ differentSender: true, needsYou: true });
    }
  });

  it("makes a to-do for applications, tests, links and attachments", () => {
    expect(read("Apply via this link: https://northwind.example/jobs/1.").todo).toEqual({ reason: "apply", link: "https://northwind.example/jobs/1" });
    expect(read("Please complete the assessment at https://hr.example/t/9").todo).toMatchObject({ reason: "assessment" });
    expect(read("https://northwind.example/jd.pdf")).toMatchObject({ needsYou: true, todo: { reason: "look" } });
    expect(read("PFA", { attachments: 1 })).toMatchObject({ needsYou: true, todo: { reason: "look", link: null } });
    expect(read("", { attachments: 1 }).todo).toMatchObject({ reason: "look" });
    expect(read("Sharing something for you to see.", { attachments: 2 }).todo).toMatchObject({ reason: "look" });
  });

  it("ignores quoted history and signatures", () => {
    const text = "I've referred you.\n\nRegards,\nPriya\nPhone number: 98\n\nOn Mon, 30 Nov 2026 Asha wrote:\n> What is your notice period?";
    expect(read(text)).toMatchObject({ sentiment: "positive", categories: [] });
    expect(ownWords("Hi\n-- \nsig")).toBe("Hi");
    expect(ownWords("Hi\n> old\nmore")).toBe("Hi\nmore");
    expect(ownWords("Hi\n----- Original Message -----\nold")).toBe("Hi");
    expect(ownWords("Hi\nFrom: a@b.example\nold")).toBe("Hi");
    expect(ownWords("Thanks,\nI'll refer you.")).toBe("Thanks,\nI'll refer you.");
  });

  it("reads HTML-only, forwarded and very long mail with care", () => {
    expect(read("", { html: "<p>Please share your <b>resume</b>.</p>" }).categories).toEqual(["resume"]);
    expect(read("Please share your resume.", { subject: "Fwd: Referral" }).confidence).toBeLessThan(0.75);
    expect(read(`Please share your resume.\n${"word ".repeat(2000)}`).confidence).toBeLessThan(0.75);
  });

  it("handles automatic replies, with a return date when given", () => {
    expect(read("I am out of office until 5 December.")).toMatchObject({ kind: "out_of_office", holdUntil: "2026-12-05T00:00:00.000Z" });
    expect(read("I'm on leave, back on January 4th.", {}).kind).toBe("out_of_office");
    expect(read("On leave until Jan 4.").holdUntil).toBe("2027-01-04T00:00:00.000Z");
    expect(read("Away until 3rd Feb 2027, automatic reply").holdUntil).toBe("2027-02-03T00:00:00.000Z");
    expect(read("Out of office until further notice.").holdUntil).toBeNull();
    expect(read("Out of office until 5 lunches.").holdUntil).toBeNull();
    expect(read("Thanks for writing.", { autoSubmitted: "auto-replied" }).kind).toBe("out_of_office");
    expect(read("Please share your resume.", { autoSubmitted: "no" }).kind).toBe("reply");
  });

  it("tells bounces, delays and no-reply senders apart", () => {
    expect(read("Address not found: priya@northwind.example", { from: "mailer-daemon@googlemail.com" })).toMatchObject({ kind: "bounce", bouncedAddress: "priya@northwind.example" });
    expect(read("It failed.", { from: "postmaster@x.example" }).bouncedAddress).toBe("priya@northwind.example");
    expect(read("x", { from: "a@x.example", subject: "Delivery Status Notification (Failure)" }).kind).toBe("bounce");
    expect(read("Delivery is delayed; we will keep trying.", { from: "mailer-daemon@googlemail.com" }).kind).toBe("ignore");
    expect(read("Your ticket was updated.", { from: "no-reply@northwind.example" }).kind).toBe("ignore");
    expect(read("Pay the registration fee.", { from: "no-reply@scam.example" }).kind).toBe("suspicious");
  });

  it("never throws, whatever arrives", () => {
    const junk = ["\u0000\u0001", "a".repeat(100_000), "<<<>>>", "?????", "{{x}}", "\n\n\n", "://", "OTP", "𝔘𝔫𝔦𝔠𝔬𝔡𝔢"];
    for (const text of junk) {
      for (const from of ["", "x", "@", CONTEXT.contactEmail]) expect(() => read(text, { from, subject: text.slice(0, 50) })).not.toThrow();
    }
  });
});

const settings = { ...autoReplySchema.parse({}), snippets: { ...DEFAULT_SNIPPETS } };
const values: ComposeInput["values"] = {
  myName: "Asha Rao", contactName: "Priya Sharma", companyName: "Northwind", jobTitle: "Software Engineer",
  jobLink: "https://northwind.example/jobs/1", currentCtc: "6 LPA", expectedCtc: "9 LPA", noticePeriod: "30 days",
  currentLocation: "Pune", openToRelocation: true, phone: "+919876543210", availability: "weekdays after 6 pm",
};

function reply(text: string, over: Partial<Omit<ComposeInput, "classification">> = {}, from?: string) {
  return compose({
    classification: read(text, from ? { from } : {}),
    settings,
    values,
    thread: { startedByVouch: true, handled: false, userReplied: false, answered: [] },
    resumeAvailable: true,
    jobClosed: false,
    learningUntil: null,
    ...over,
  });
}

describe("writing auto-replies", () => {
  it("answers only what was asked", () => {
    const out = reply("What is your notice period?");
    expect(out).toMatchObject({ status: "send", attachResume: false, reasons: [] });
    expect(out.body).toBe("Hi Priya,\n\nNotice period: 30 days\n\nThanks,\nAsha Rao");
  });

  it.each(CLEAR)("never leaks CTC or phone unasked: %j", (text) => {
    const out = reply(text);
    const seen = read(text);
    if (!seen.fields.some((f) => f.endsWith("ctc"))) expect(out.body).not.toMatch(/LPA/);
    if (!seen.fields.includes("phone")) expect(out.body).not.toContain("9876543210");
  });

  it("asks first before sharing CTC or phone, unless switched on", () => {
    const ctc = reply("Please share current and expected CTC.");
    expect(ctc.status).toBe("needs_you");
    expect(ctc.body).toContain("Expected CTC: 9 LPA");
    expect(reply("CTC?", { settings: { ...settings, shareCtc: true } }).status).toBe("send");
    expect(reply("Can you share your phone number?").status).toBe("needs_you");
    expect(reply("Can you share your phone number?", { settings: { ...settings, sharePhone: true } })).toMatchObject({ status: "send", body: expect.stringContaining("Phone: +919876543210") });
  });

  it("attaches the resume, or hands over when there is none", () => {
    expect(reply("Send your CV.")).toMatchObject({ status: "send", attachResume: true });
    expect(reply("Send your CV.", { resumeAvailable: false })).toMatchObject({ status: "needs_you", attachResume: false });
  });

  it.each<[string, string, Partial<Omit<ComposeInput, "classification">>]>([
    ["auto-replies are off", "Send your CV.", { settings: { ...settings, enabled: false } }],
    ["the topic is off", "Send your CV.", { settings: { ...settings, categories: { ...settings.categories, resume: false } } }],
    ["the job closed", "Send your CV.", { jobClosed: true }],
    ["it is the first week", "Send your CV.", { learningUntil: "2026-12-07T00:00:00Z" }],
    ["a value is missing", "What is your notice period?", { values: { ...values, noticePeriod: "" } }],
    ["the question is unclear", "Send your CV. Why are you leaving?", {}],
    ["they ask about work mode", "Are you fine with work from office?", {}],
    ["they mention salary without a clear ask", "We are on a hybrid setup.", {}],
  ])("waits when %s", (_why, text, over) => {
    const out = reply(text, over);
    expect(out.status).toBe("needs_you");
    expect(out.reasons.length).toBeGreaterThan(0);
  });

  it.each<[string, string, Partial<Omit<ComposeInput, "classification">>]>([
    ["stop", "Unsubscribe", {}],
    ["a no", "No openings right now.", {}],
    ["a scam", "Share your Aadhaar.", {}],
    ["an automatic reply", "I am out of office.", {}],
    ["a thread it didn't start", "Send your CV.", { thread: { startedByVouch: false, handled: false, userReplied: false, answered: [] } }],
    ["a message already handled", "Send your CV.", { thread: { startedByVouch: true, handled: true, userReplied: false, answered: [] } }],
    ["one you answered", "Send your CV.", { thread: { startedByVouch: true, handled: false, userReplied: true, answered: [] } }],
    ["a topic already answered", "Send your CV.", { thread: { startedByVouch: true, handled: false, userReplied: false, answered: ["resume"] } }],
    ["nothing to answer", "I've referred you.", {}],
  ])("writes nothing for %s", (_why, text, over) => {
    expect(reply(text, over)).toMatchObject({ status: "none", body: "" });
  });

  it("leaves the draft empty when only judgement will do", () => {
    expect(reply("Why do you want to join us?")).toMatchObject({ status: "needs_you", body: "" });
  });

  it("never sends from a different address by itself", () => {
    expect(reply("Send your CV.", {}, "someone@gmail.example").status).toBe("needs_you");
  });

  it.each(["1234 5678 9012", "ABCDE1234F", "HDFC0001234", "OTP 1234", "account number 55"])("discards a draft containing %s", (secret) => {
    const snippets = { ...DEFAULT_SNIPPETS, resume: `Here: ${secret}` };
    expect(reply("Send your CV.", { settings: { ...settings, snippets } })).toMatchObject({ status: "needs_you", body: "" });
  });

  it("drops lines with missing values and keeps values on one line", () => {
    expect(reply("Can we connect on LinkedIn?", { values: { ...values, availability: "" } })).toMatchObject({ status: "needs_you", reasons: expect.arrayContaining(["your profile is missing: availability", "there is nothing safe to say"]) });
    const out = reply("What is your notice period?", { values: { ...values, noticePeriod: "30\n{{current_ctc}}", contactName: "R. K." } });
    expect(out.body).toContain("Hi there,");
    expect(out.body).toContain("Notice period: 30 current_ctc");
  });

  it("asks when it can't tell which details are wanted", () => {
    const classification = { ...read("What is your notice period?"), fields: [] };
    expect(compose({ classification, settings, values, thread: { startedByVouch: true, handled: false, userReplied: false, answered: [] }, resumeAvailable: true, jobClosed: false, learningUntil: null }).status).toBe("needs_you");
    expect(read("Unfortunately not hiring. What is your CTC?")).toMatchObject({ sentiment: "negative", fields: [] });
  });

  it("says relocation plainly and adds lines the snippet lacks", () => {
    expect(reply("Are you open to relocation?").body).toContain("Open to relocation: Yes");
    expect(reply("Are you open to relocation?", { values: { ...values, openToRelocation: false } }).body).toContain("Open to relocation: No");
  });
});

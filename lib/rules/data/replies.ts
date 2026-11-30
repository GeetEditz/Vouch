/** Words and patterns for reading replies. Logic lives in lib/rules/classify.ts. */

export const CATEGORY_ORDER = [
  "confirmations",
  "talent_details",
  "resume",
  "job_details",
  "email_source",
  "application_next_step",
  "assessments",
  "connect_further",
] as const;
export type Category = (typeof CATEGORY_ORDER)[number];

export const CATEGORY_PATTERNS: Record<Category, RegExp[]> = {
  talent_details: [
    /\b(current|expected|present)\s+(ctc|salary|package|compensation|pay)\b/,
    /\b(ctc|ectc|cctc|lpa)\b/,
    /\b(salary|compensation)\b/,
    /\bcurrently drawing\b/,
    /\bnoti(ce|c)\s*(period)?\b/,
    /\bhow soon (can|could) (you|u) join\b/,
    /\b(when can you join|joining date|earliest joining)\b/,
    /\breloca(te|tion)\b/,
    /\b(current location|where are you (based|located)|which city)\b/,
    /\b(work from office|wfo|hybrid|onsite|on-site)\b/,
    /\b(phone|mobile|contact)\s*(number|no\.?)\b/,
  ],
  email_source: [
    /\bhow did you (get|find) (my )?(email|mail|id|address|contact)\b/,
    /\bwhere did you (get|find) (my )?(email|mail|id|address|contact)\b/,
    /\bhow do you have my\b/,
    /\bwho gave you my\b/,
  ],
  application_next_step: [
    /\breferral link\b/,
    /\b(apply|register) (through|via|on|at|using|here)\b/,
    /\bcareers? (page|portal|site)\b/,
    /\b(job|referral|application) portal\b/,
    /\b(fill|complete|submit) (out |in )?(the |this )?(form|application)\b/,
    /\bsubmit your application\b/,
  ],
  resume: [
    /\b(resume|resum|reusme|resme|cv|curriculum vitae)\b/,
    /\b(updated|your) profile\b/,
  ],
  job_details: [
    /\b(job|req|requisition|position|opening) ?(id|code|number)\b/,
    /\brequisition\b/,
    /\bwhich (role|position|job|opening|profile)\b/,
    /\bwhat (role|position) (are|is)\b/,
    /\b(job|jd) link\b/,
    /\blink (to|of) the (job|role|position|opening|posting)\b/,
    /\bposting\b/,
  ],
  connect_further: [
    /\blinkedin\b/,
    /\bconnect with\b/,
    /\b(a|quick|short) (\w+ )?call\b/,
    /\bhop on\b/,
    /\b(meet|meeting)\b/,
  ],
  confirmations: [
    /(?<!which \w+ )\b(are|r) you (still )?(interested|looking)\b/,
    /\bstill interested\b/,
    /\b(please |kindly )?confirm\b/,
    /\backnowledge\b/,
    /(?<!how )\bdid you (receive|get) (my|our|the)\b/,
  ],
  assessments: [
    /\b(assessment|assignment|hackerrank|hackerearth|codility|testgorilla)\b/,
    /\b(coding|online|screening|aptitude|technical) (test|round|challenge)\b/,
    /\btake[- ]home\b/,
  ],
};

/** Which personal details are being asked for, so nothing unasked is shared. */
export const TALENT_FIELDS = {
  current_ctc: /\b(current|present)\s+(ctc|salary|package|compensation|pay)\b|\bcctc\b|\bcurrently drawing\b|\bcurrent and expected\b/,
  expected_ctc: /\bexpected\s+(ctc|salary|package|compensation|pay)\b|\bectc\b|\b(salary|ctc) expectations?\b|\bcurrent and expected\b/,
  notice_period: /\bnoti(ce|c)\s*(period)?\b|\bhow soon (can|could) (you|u) join\b|\b(when can you join|joining date|earliest joining)\b/,
  relocation: /\breloca(te|tion)\b/,
  current_location: /\b(current location|where are you (based|located)|which city)\b/,
  work_mode: /\b(work from office|wfo|hybrid|onsite|on-site)\b/,
  phone: /\b(phone|mobile|contact)\s*(number|no\.?)\b/,
} as const;
export type TalentField = keyof typeof TALENT_FIELDS;
/** "CTC?" or "salary" with no current/expected means both. */
export const ANY_PAY = /\b(ctc|salary|compensation|lpa)\b/;

export const STOP_PATTERNS = [
  /^\W*stop\W*$/m,
  /\bplease stop\b/,
  /\bstop (emailing|mailing|contacting|messaging|sending)\b/,
  /\bunsubscribe\b/,
  /\bremove me\b/,
  /\b(do not|don'?t|dont|never) (contact|email|mail|message|write to) (me|us)\b/,
  /\bnot interested\b/,
  /\bmat (bhejo|bhejna|karo mail)\b/,
];

export const NEGATIVE_PATTERNS = [
  /\b(position|role|opening|vacancy|requirement) (has been |is |was |got )?(filled|closed|on hold)\b/,
  /\bunfortunately\b/,
  /\b(not|no longer) hiring\b/,
  /\bhiring freeze\b/,
  /\bno (openings?|vacanc(y|ies)|positions?) (right now|currently|at (the|this) (moment|time)|available|for)\b/,
  /\b(can'?t|cannot|cant|unable to|not able to|won'?t be able to|will not be able to) (refer|help|forward|assist)\b/,
  /\b(not|n't) (in a position to|allowed to) refer\b/,
  /\bwe (are|have) (not|decided not)\b/,
  /\bsorry,? (i|we) (can'?t|cannot|won'?t)\b/,
];

export const POSITIVE_PATTERNS = [
  /\b(i have |i've |ive )?referred\b/,
  /\b(i'?ll|i will|will|can) refer\b/,
  /\b(happy|glad) to (refer|help|share your)\b/,
  /\b(shared|forwarded|passed on|submitted) your (profile|resume|cv|details)\b/,
  /\bforwarded (it|this) (to|on)\b/,
  /\b(here'?s|here is|sharing|find) (the |a |your )?referral link\b/,
  /\b(let'?s|we can|can we) (schedule|set up) (a |an )?(call|interview|chat)\b/,
  /\bshortlisted\b/,
  /\brefer kar (diya|dunga|deta|dungi)\b/,
];

/** Phrases that make the meaning uncertain, so a person should look. */
export const UNCERTAIN_PATTERNS = [
  /\b(maybe|not sure|might|let me (check|see)|will see|not certain)\b/,
  /\b(yeah right|good luck with that|lol)\b/,
  /🙄|😒/u,
];

export const NEGATION_BEFORE = /\b(don'?t|dont|do not|no need|not required|not needed|already|have your|got your)\b/;
export const NEGATION_AFTER = /^\W*(is )?(not (required|needed|necessary))\b/;

export const HINGLISH_HINTS = /\b(bhai|yaar|karo|kar do|bhejo|bhej do|hai kya|hogaya|ho gaya|chahiye|aap|tum)\b/;

export const BOUNCE_SENDER = /^(mailer-daemon|postmaster)@/;
export const BOUNCE_TEXT = /\b(delivery status notification|undelivered mail|delivery (has )?failed|address not found|user unknown|mailbox (not found|unavailable)|could not be delivered|550[ -]5\.)\b/;
export const DELAY_TEXT = /\b(delivery (is )?delayed|delivery incomplete|will (keep )?(retry|trying)|temporar(y|ily) (failure|problem|deferred))\b/;
export const NOREPLY_SENDER = /^(no-?reply|do-?not-?reply|notifications?|mailer)([.+_-][^@]*)?@/;
export const OOO_TEXT = /\b(out of (the )?office|automatic reply|auto[- ]?reply|on (annual |sick |maternity |paternity )?leave|(currently )?away (until|till|from)|limited access to (e?mail)|will (be back|respond when i return))\b/;

export const SCAM_PATTERNS: [string, RegExp][] = [
  ["asks for money", /\b(registration|security|training|processing|verification|joining|application) (fee|deposit|charge|amount)\b|\brefundable deposit\b|\bpay(ment)? (of )?(rs\.?|inr|₹|\$) ?\d|\bpay (the|a) (fee|deposit|amount)\b|\b(you (need|have)|you must|kindly|please) (to )?pay\b|\bpayment is required\b/],
  ["asks for identity or bank details", /\b(aadhaa?r|pan (card|number|no|details)|bank (account|details)|account number|ifsc|upi pin|cvv)\b/],
  ["asks for a one-time password", /\b(share|send|tell|give)\b[^.?!]{0,40}\botp\b|\botp\b[^.?!]{0,30}\b(share|send)\b/],
  ["moves you to WhatsApp or Telegram", /\bwhats ?app (me )?only\b|\bonly (on|via|through) whats ?app\b|\btelegram\b/],
  ["uses a shortened link", /https?:\/\/(bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd|tiny\.cc|shorturl\.at)\//],
];

export const URGENT_TEXT = /\b(urgent(ly)?|immediately|within (24|12|2|one) (hours?|day)|today itself|last chance|act now|limited (slots|seats))\b/;

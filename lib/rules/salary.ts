/** Annual salary in rupees from labels like "₹12L – ₹18L" or "INR 50,000 per month". */

export type Salary = { min: number | null; max: number | null };

const NONE: Salary = { min: null, max: null };
const UNIT_VALUE: Record<string, number> = {
  l: 100_000,
  lac: 100_000,
  lacs: 100_000,
  lakh: 100_000,
  lakhs: 100_000,
  lpa: 100_000,
  cr: 10_000_000,
  crore: 10_000_000,
  crores: 10_000_000,
  k: 1_000,
};
const AMOUNT = String.raw`(?:₹|rs\.?|inr)?\s*(\d+(?:,\d{2,3})*(?:\.\d+)?)\s*(lpa|lakhs?|lacs?|l|crores?|cr|k)?(?![a-z])`;
const RANGE = new RegExp(`${AMOUNT}\\s*(?:-|–|—|to)\\s*${AMOUNT}`, "i");
const SINGLE = new RegExp(AMOUNT, "i");

export function parseSalaryInr(label: string): Salary {
  const text = label.toLowerCase();
  // Only rupee figures. Other currencies are ignored, never converted.
  if (/\$|usd|eur|€|£|gbp|sgd|aed/.test(text)) return NONE;
  if (!/(₹|rs\.?\s*\d|inr|lpa|lakh|lac|crore|\d\s*(l|cr)\b)/.test(text)) return NONE;

  const monthly = /per month|\/\s*month|\bp\.?m\.?\b|monthly/.test(text);
  const value = (digits: string, unit: string | undefined) =>
    Math.round(Number(digits.replace(/,/g, "")) * (unit ? UNIT_VALUE[unit]! : 1) * (monthly ? 12 : 1));

  const range = RANGE.exec(text);
  if (range) {
    const [, low, lowUnit, high, highUnit] = range;
    // "12-18 LPA": the unit after the second figure applies to both.
    const min = value(low!, lowUnit ?? highUnit);
    const max = value(high!, highUnit ?? lowUnit);
    return plausible(min) && plausible(max) && min <= max ? { min, max } : NONE;
  }

  const single = SINGLE.exec(text);
  if (!single) return NONE;
  const amount = value(single[1]!, single[2]);
  return plausible(amount) ? { min: amount, max: amount } : NONE;
}

/** Between ₹60k and ₹50 crore a year; anything else is a misread. */
const plausible = (amount: number) => amount >= 60_000 && amount <= 500_000_000;

/** schema.org JobPosting from JSON-LD (cases J1–J15). Used by the extractor and the ingestion adapters. */
import { parseExperience, type ExperienceRange } from "./experience.ts";
import { htmlToText, jsonLdBlocks } from "./html.ts";

type Json = Record<string, unknown>;

export type JobPosting = {
  title: string;
  company: string;
  companyDomain: string | null;
  locations: string[];
  remote: boolean | null;
  description: string;
  employmentType: string | null;
  experience: ExperienceRange;
  salaryMinInr: number | null;
  salaryMaxInr: number | null;
  postedAt: string | null;
  expiresAt: string | null;
  url: string | null;
};

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
const text = (value: unknown): string => (typeof value === "string" ? htmlToText(value).replace(/\s+/g, " ").trim() : typeof value === "number" ? String(value) : "");

function walk(node: unknown, found: Json[], depth = 0) {
  if (depth > 6) return;
  if (Array.isArray(node)) for (const item of node) walk(item, found, depth + 1);
  else if (isObject(node)) {
    if (asArray(node["@type"]).includes("JobPosting")) found.push(node);
    for (const value of Object.values(node)) if (typeof value === "object") walk(value, found, depth + 1);
  }
}

export function findJobPostings(html: string): Json[] {
  const found: Json[] = [];
  walk(jsonLdBlocks(html), found);
  return found;
}

export function isoDate(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export function resolveUrl(value: unknown, base: string): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim(), base);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function location(value: unknown): string {
  if (typeof value === "string") return text(value);
  if (!isObject(value)) return "";
  const address = value.address;
  if (typeof address === "string") return text(address);
  if (!isObject(address)) return text(value.name);
  const country = isObject(address.addressCountry) ? address.addressCountry.name : address.addressCountry;
  return [address.addressLocality, address.addressRegion, country].map(text).filter(Boolean).join(", ");
}

function experience(requirement: unknown, fallback: string): ExperienceRange {
  if (isObject(requirement) && typeof requirement.monthsOfExperience !== "undefined") {
    const months = Number(requirement.monthsOfExperience);
    if (Number.isFinite(months) && months >= 0) return { min: Math.floor(months / 12), max: null };
  }
  const stated = parseExperience(typeof requirement === "string" ? requirement : "");
  return stated.min !== null || stated.max !== null ? stated : parseExperience(fallback);
}

function salary(value: unknown): { min: number | null; max: number | null } {
  const none = { min: null, max: null };
  if (!isObject(value) || text(value.currency).toUpperCase() !== "INR") return none;
  const amount = value.value;
  const unit = isObject(amount) ? text(amount.unitText).toUpperCase() : "";
  const factor = unit === "MONTH" ? 12 : unit === "YEAR" || unit === "" ? 1 : 0;
  const number = (v: unknown) => (factor && Number(v) > 0 ? Math.round(Number(v) * factor) : null);
  if (!isObject(amount)) return { min: number(amount), max: number(amount) };
  return { min: number(amount.minValue ?? amount.value), max: number(amount.maxValue ?? amount.value) };
}

export function toJobPosting(node: Json, pageUrl: string): JobPosting {
  const org = node.hiringOrganization;
  const company = isObject(org) ? text(org.name) : text(org);
  const site = isObject(org) ? resolveUrl(org.sameAs ?? org.url, pageUrl) : null;
  const description = typeof node.description === "string" ? htmlToText(node.description) : "";
  const money = salary(node.baseSalary);

  return {
    title: text(node.title),
    company,
    companyDomain: site && !/linkedin|facebook|twitter|instagram/i.test(site) ? new URL(site).hostname.replace(/^www\./, "") : null,
    locations: asArray(node.jobLocation).map(location).filter(Boolean),
    remote: asArray(node.jobLocationType).includes("TELECOMMUTE") ? true : null,
    description,
    employmentType: text(asArray(node.employmentType)[0]) || null,
    experience: experience(node.experienceRequirements, description),
    salaryMinInr: money.min,
    salaryMaxInr: money.max,
    postedAt: isoDate(node.datePosted),
    expiresAt: isoDate(node.validThrough),
    url: resolveUrl(node.url, pageUrl),
  };
}

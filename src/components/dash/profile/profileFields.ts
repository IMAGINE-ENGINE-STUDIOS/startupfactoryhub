import { INDUSTRIES } from "@/lib/constants";
import type { DashRole } from "../dashNav";

// What each user type fills in. The Profile tab draws, edits and saves from
// this list; a new field is one line here.

export type ProfileTable =
  | "profiles" | "companies" | "investor_profiles" | "mentor_profiles" | "student_profiles" | "accelerator_profiles";

export type FieldKind = "text" | "long" | "url" | "int" | "decimal" | "money" | "one" | "many" | "tags" | "yesno";

export interface Field {
  key: string;
  kind: FieldKind;
  options?: readonly { value: string; label: string }[];
  required?: boolean;
  /** Counts towards "profile complete". */
  counts?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
}
export interface FieldGroup {
  id: string;
  table: ProfileTable;
  fields: Field[];
}

const same = (values: string[]) => values.map((value) => ({ value, label: value }));
const SECTORS = same([
  "Technology", "Healthcare", "Fintech", "E-commerce", "AI/ML", "SaaS", "Biotech", "Clean Energy", "Education", "Real Estate",
]);

const YOU: FieldGroup = {
  id: "you",
  table: "profiles",
  fields: [
    { key: "full_name", kind: "text", required: true, counts: true },
    { key: "location", kind: "text", counts: true },
    { key: "bio", kind: "long", counts: true },
    { key: "website", kind: "url" },
    { key: "linkedin_url", kind: "url", counts: true, placeholder: "https://linkedin.com/in/" },
  ],
};

const GUIDE: FieldGroup[] = [
  YOU,
  {
    id: "mentoring",
    table: "mentor_profiles",
    fields: [
      { key: "expertise_areas", kind: "many", counts: true, options: same([
        "Strategy", "Marketing", "Sales", "Product", "Technology", "Finance", "Operations", "HR", "Legal", "Fundraising",
      ]) },
      { key: "years_of_experience", kind: "int", counts: true, min: 0, max: 80 },
      { key: "is_accepting_mentees", kind: "yesno" },
      { key: "max_mentees", kind: "int", min: 1, max: 50 },
      { key: "hourly_rate", kind: "money", min: 0 },
      { key: "scheduling_link", kind: "url", placeholder: "https://calendly.com/" },
    ],
  },
];

export const PROFILE_GROUPS: Record<DashRole, FieldGroup[]> = {
  startup: [
    {
      id: "company",
      table: "companies",
      fields: [
        { key: "name", kind: "text", required: true, counts: true },
        { key: "industry", kind: "one", options: INDUSTRIES, required: true, counts: true },
        { key: "description", kind: "long", counts: true },
        { key: "stage", kind: "one", counts: true, options: [
          { value: "idea", label: "Idea" }, { value: "prototype", label: "Prototype" }, { value: "mvp", label: "MVP" },
          { value: "growth", label: "Growth" }, { value: "scale", label: "Scale" },
        ] },
        { key: "looking_for", kind: "many", counts: true, options: same([
          "Funding", "Mentorship", "Co-founders", "Employees", "Advisors", "Customers", "Partners", "Office Space",
        ]) },
        { key: "website", kind: "url", counts: true },
        { key: "location", kind: "text", counts: true },
        { key: "country", kind: "text", placeholder: "USA" },
        { key: "state", kind: "text", placeholder: "FL" },
        { key: "team_size", kind: "int", min: 1 },
        { key: "founded_year", kind: "int", min: 1900, max: new Date().getFullYear() },
        { key: "is_women_owned", kind: "yesno" },
        { key: "is_minority_owned", kind: "yesno" },
      ],
    },
    YOU,
  ],
  investor: [
    YOU,
    {
      id: "investing",
      table: "investor_profiles",
      fields: [
        { key: "investment_range_min", kind: "money", counts: true, min: 0 },
        { key: "investment_range_max", kind: "money", counts: true, min: 0 },
        { key: "preferred_stages", kind: "many", counts: true, options: same(["Pre-Seed", "Seed", "Series A", "Series B", "Series C", "Growth", "IPO"]) },
        { key: "preferred_industries", kind: "many", counts: true, options: SECTORS },
      ],
    },
  ],
  advisor: GUIDE,
  mentor: GUIDE,
  student: [
    YOU,
    {
      id: "studies",
      table: "student_profiles",
      fields: [
        { key: "university", kind: "text", counts: true },
        { key: "major", kind: "text", counts: true },
        { key: "graduation_year", kind: "int", counts: true, min: 1950, max: new Date().getFullYear() + 15 },
        { key: "interests", kind: "tags", counts: true },
      ],
    },
  ],
  accelerator: [
    {
      id: "organization",
      table: "accelerator_profiles",
      fields: [
        { key: "organization_name", kind: "text", required: true, counts: true },
        { key: "website", kind: "url", counts: true },
        { key: "description", kind: "long", counts: true },
        { key: "founded_year", kind: "int", min: 1900, max: new Date().getFullYear() },
        { key: "address", kind: "text", counts: true },
        { key: "city", kind: "text", counts: true },
        { key: "country", kind: "text", counts: true },
      ],
    },
    {
      id: "program",
      table: "accelerator_profiles",
      fields: [
        { key: "program_duration", kind: "one", counts: true, options: same(["8 weeks", "10 weeks", "12 weeks", "16 weeks", "6 months", "12 months"]) },
        { key: "funding_offered", kind: "money", min: 0 },
        { key: "equity_percentage", kind: "decimal", min: 0, max: 100 },
        { key: "is_accepting_applications", kind: "yesno" },
        { key: "industries_focus", kind: "many", counts: true, options: SECTORS },
      ],
    },
    YOU,
  ],
  member: [YOU],
};

export type SectionId =
  | "about" | "experience" | "resume" | "deck" | "dataroom" | "team" | "qa" | "alumni"
  | "posts" | "availability" | "bookings" | "subscription" | "payouts";

/** The sections, in order. Bookings only show to paying members. */
export const PROFILE_SECTIONS: Record<DashRole, SectionId[]> = {
  startup: ["about", "deck", "dataroom", "team", "qa", "posts", "availability", "bookings", "subscription", "payouts"],
  investor: ["about", "posts", "availability", "bookings", "subscription", "payouts"],
  advisor: ["about", "experience", "resume", "posts", "availability", "bookings", "subscription", "payouts"],
  mentor: ["about", "experience", "resume", "posts", "availability", "bookings", "subscription", "payouts"],
  student: ["about", "resume", "posts", "availability", "bookings", "subscription", "payouts"],
  accelerator: ["about", "alumni", "posts", "availability", "bookings", "subscription", "payouts"],
  member: ["about", "resume", "posts", "availability", "bookings", "subscription", "payouts"],
};

export type Row = Record<string, unknown>;
export type Draft = Record<string, string | string[] | boolean | null>;
export const draftKey = (table: ProfileTable, key: string) => `${table}.${key}`;

export const isFilled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim() !== "" : v !== null && v !== undefined);

const plain = (s: string) => s.toLowerCase().replace(/[\s_-]+/g, "");
/** Older rows spell the same option in several ways ("Pre-seed", "series_a"). */
export const canonical = (value: string, options: Field["options"] = []) =>
  options.find((o) => o.value === value || plain(o.value) === plain(value) || plain(o.label) === plain(value))?.value ?? value;

export function toDraft(field: Field, value: unknown): Draft[string] {
  if (field.kind === "many" || field.kind === "tags") {
    return [...new Set(((value as string[] | null) ?? []).map((v) => canonical(v, field.options)))];
  }
  if (field.kind === "yesno") return (value as boolean | null) ?? null;
  if (value === null || value === undefined) return "";
  return field.kind === "one" ? canonical(String(value), field.options) : String(value);
}

/** The value to store, or the key of what is wrong with it. */
export function fromDraft(field: Field, value: Draft[string]): { value: unknown } | { problem: string } {
  if (Array.isArray(value) || typeof value === "boolean" || value === null) return { value };
  const text = value.trim();
  if (!text) return field.required ? { problem: "pf.needed" } : { value: null };
  if (field.kind === "url") {
    // People type "company.com"; links need the protocol.
    const url = /^https?:\/\//i.test(text) ? text : `https://${text}`;
    try {
      if (!new URL(url).hostname.includes(".")) return { problem: "pf.badUrl" };
    } catch {
      return { problem: "pf.badUrl" };
    }
    return { value: url };
  }
  if (field.kind === "int" || field.kind === "money" || field.kind === "decimal") {
    const n = Number(text);
    if (!Number.isFinite(n) || (field.kind !== "decimal" && !Number.isInteger(n))) return { problem: "pf.badNumber" };
    if ((field.min !== undefined && n < field.min) || (field.max !== undefined && n > field.max)) return { problem: "pf.badNumber" };
    return { value: n };
  }
  return { value: text };
}

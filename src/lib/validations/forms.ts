import { z } from "zod";

export const SERVICE_INTEREST_OPTIONS = [
  { id: "books", label: "Bookkeeping & Financial Management" },
  { id: "grants", label: "Grant Research, Writing & Reporting" },
  { id: "management", label: "Nonprofit Management & Governance Support" },
] as const;

export const ORGANISATION_TYPE_OPTIONS = [
  { value: "nonprofit", label: "Nonprofit / Charity / NGO" },
  { value: "emerging_nonprofit", label: "Emerging / Newly Forming Nonprofit" },
  { value: "small_business", label: "Small or Mid-Sized Business" },
  { value: "other", label: "Other Mission-Driven Organisation" },
] as const;

export const ANNUAL_BUDGET_OPTIONS = [
  { value: "under_100k", label: "Under $100K" },
  { value: "100k_to_500k", label: "$100K–$500K" },
  { value: "over_500k", label: "Over $500K" },
] as const;

export function getAnnualBudgetLabel(value?: string): string | undefined {
  if (!value) return undefined;
  return ANNUAL_BUDGET_OPTIONS.find((option) => option.value === value)?.label;
}

export const CONTRACTOR_TRACK_OPTIONS = [
  { value: "grants", label: "Grant Research & Proposal Writing" },
  { value: "bookkeeping", label: "Bookkeeping & Fund Accounting" },
  { value: "management", label: "Nonprofit Management & Operations" },
  { value: "multi_discipline", label: "Multi-Discipline (Grants + Finance)" },
] as const;

export const AVAILABILITY_OPTIONS = [
  { value: "under_10", label: "Up to 10 hours / week" },
  { value: "10_to_20", label: "10–20 hours / week" },
  { value: "20_to_30", label: "20–30 hours / week" },
  { value: "30_plus", label: "30+ hours / week" },
] as const;

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .optional()
    .or(z.literal(""));

const optionalHttpUrl = z
  .string()
  .trim()
  .max(300, "URL must be 300 characters or fewer")
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Please enter a valid http(s) URL" }
  )
  .optional()
  .or(z.literal(""));

export const discoveryCallSchema = z.object({
  contactName: z
    .string()
    .trim()
    .min(2, "Please enter your name")
    .max(120, "Name must be 120 characters or fewer"),
  organisationName: z
    .string()
    .trim()
    .min(2, "Please enter your organisation name")
    .max(160, "Organisation name must be 160 characters or fewer"),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(160, "Email must be 160 characters or fewer"),
  phone: optionalTrimmedString(40),
  country: z
    .string()
    .trim()
    .min(2, "Please enter your country")
    .max(100, "Country must be 100 characters or fewer"),
  timezone: optionalTrimmedString(80),
  organisationType: z.enum(
    ["nonprofit", "emerging_nonprofit", "small_business", "other"],
    { message: "Please select your organisation type" }
  ),
  annualBudgetRange: z
    .enum(["under_100k", "100k_to_500k", "over_500k"])
    .optional()
    .or(z.literal("")),
  servicesInterested: z
    .array(z.enum(["books", "grants", "management"]))
    .min(1, "Please select at least one service area"),
  message: z
    .string()
    .trim()
    .min(15, "Please share a brief overview (at least 15 characters)")
    .max(2500, "Message must be 2,500 characters or fewer"),
  consentAccepted: z.literal(true, {
    message: "Please confirm you have read our draft privacy notice",
  }),
  website: z.string().max(200).optional(),
  formToken: z.string().max(400).optional(),
});

export type DiscoveryCallInput = z.infer<typeof discoveryCallSchema>;

export const contractorApplicationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Please enter your full name")
    .max(120, "Name must be 120 characters or fewer"),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(160, "Email must be 160 characters or fewer"),
  phone: optionalTrimmedString(40),
  country: z
    .string()
    .trim()
    .min(2, "Please enter your country")
    .max(100, "Country must be 100 characters or fewer"),
  timezone: optionalTrimmedString(80),
  primaryTrack: z.enum(
    ["grants", "bookkeeping", "management", "multi_discipline"],
    { message: "Please select your primary practice track" }
  ),
  yearsExperience: optionalTrimmedString(40),
  skillsText: z
    .string()
    .trim()
    .max(400, "Skills list must be 400 characters or fewer")
    .optional()
    .or(z.literal("")),
  availability: z.enum(["under_10", "10_to_20", "20_to_30", "30_plus"], {
    message: "Please select your weekly availability",
  }),
  portfolioUrl: optionalHttpUrl,
  coverNote: z
    .string()
    .trim()
    .min(20, "Please share a short note about your experience and goals (at least 20 characters)")
    .max(3000, "Cover note must be 3,000 characters or fewer"),
  consentAccepted: z.literal(true, {
    message: "Please confirm you have read our draft privacy notice",
  }),
  website: z.string().max(200).optional(),
  formToken: z.string().max(400).optional(),
});

export type ContractorApplicationInput = z.infer<typeof contractorApplicationSchema>;

export function parseSkillsList(skillsText?: string): string[] {
  if (!skillsText) return [];
  return skillsText
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, 20);
}

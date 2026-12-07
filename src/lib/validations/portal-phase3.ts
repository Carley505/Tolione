import { z } from "zod";
import { SUPPORTED_CURRENCIES } from "@/lib/formatters";

export const LEAD_STAGES = ["new", "contacted", "proposal", "won", "lost"] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const ORG_STATUSES = ["onboarding", "active", "paused", "archived"] as const;
export type OrganisationStatus = (typeof ORG_STATUSES)[number];

export const SERVICE_PILLARS = ["books", "grants", "management"] as const;
export type ServicePillar = (typeof SERVICE_PILLARS)[number];

export const CONTRACTOR_APPLICATION_STATUSES = [
  "submitted",
  "reviewing",
  "interview",
  "accepted",
  "declined",
] as const;
export type ContractorApplicationStatus =
  (typeof CONTRACTOR_APPLICATION_STATUSES)[number];

export const CONTRACTOR_TRACKS = [
  "grants",
  "bookkeeping",
  "management",
  "multi_discipline",
] as const;
export type ContractorTrack = (typeof CONTRACTOR_TRACKS)[number];

export const CONTRACTOR_STATUSES = [
  "invited",
  "onboarding",
  "active",
  "offboarded",
] as const;
export type ContractorStatus = (typeof CONTRACTOR_STATUSES)[number];

export const ASSIGNMENT_ROLES = ["staff", "contractor", "reviewer"] as const;
export type AssignmentRole = (typeof ASSIGNMENT_ROLES)[number];

export const onboardingChecklistItemSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(200),
  completed: z.boolean(),
  updatedAt: z.string().nullable(),
});

export type OnboardingChecklistItem = z.infer<typeof onboardingChecklistItemSchema>;

export const DEFAULT_ONBOARDING_LABELS = [
  "Sign engagement agreement and privacy consent",
  "Collect nonprofit registration and governing documents",
  "Confirm fiscal year-end and reporting currency",
  "Grant read-only accounting and workspace access",
  "Complete kickoff call and reporting calendar setup",
] as const;

export function createDefaultOnboardingChecklist(): OnboardingChecklistItem[] {
  return DEFAULT_ONBOARDING_LABELS.map((label, idx) => ({
    id: `step-${idx + 1}`,
    label,
    completed: false,
    updatedAt: null,
  }));
}

export function normalizeOnboardingChecklist(raw: unknown): OnboardingChecklistItem[] {
  const parsed = z.array(onboardingChecklistItemSchema).safeParse(raw);
  if (parsed.success && parsed.data.length > 0) {
    return parsed.data;
  }
  return createDefaultOnboardingChecklist();
}

export const leadUpdateSchema = z
  .object({
    stage: z.enum(LEAD_STAGES).optional(),
    softDelete: z.boolean().optional(),
  })
  .refine(
    (data) => data.stage !== undefined || data.softDelete === true,
    "Specify a stage update or deletion flag."
  );

export const convertLeadToClientSchema = z.object({
  organisationName: z.string().trim().min(2, "Organisation name is required.").max(160),
  country: z.string().trim().min(2, "Country is required.").max(80),
  timezone: z.string().trim().min(2, "Timezone is required.").max(80),
  fiscalYearEnd: z.string().trim().max(40).optional().or(z.literal("")),
  services: z
    .array(z.enum(SERVICE_PILLARS))
    .min(1, "Select at least one service pillar."),
  internalNotes: z.string().trim().max(4000).optional().or(z.literal("")),
  contactName: z.string().trim().min(2, "Primary contact name is required.").max(120),
  contactEmail: z.string().trim().email("Enter a valid contact email."),
  contactPhone: z.string().trim().max(40).optional().or(z.literal("")),
  contactTitle: z.string().trim().max(120).optional().or(z.literal("")),
  invitePrimaryContact: z.boolean().default(true),
});

export const createOrganisationSchema = z.object({
  name: z.string().trim().min(2, "Organisation name is required.").max(160),
  country: z.string().trim().min(2, "Country is required.").max(80),
  timezone: z.string().trim().min(2, "Timezone is required.").max(80),
  fiscalYearEnd: z.string().trim().max(40).optional().or(z.literal("")),
  services: z
    .array(z.enum(SERVICE_PILLARS))
    .min(1, "Select at least one service pillar."),
  status: z.enum(ORG_STATUSES).default("onboarding"),
  internalNotes: z.string().trim().max(4000).optional().or(z.literal("")),
});

export const updateOrganisationSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  country: z.string().trim().min(2).max(80).optional(),
  timezone: z.string().trim().min(2).max(80).optional(),
  fiscalYearEnd: z.string().trim().max(40).nullable().optional(),
  services: z.array(z.enum(SERVICE_PILLARS)).min(1).optional(),
  status: z.enum(ORG_STATUSES).optional(),
  onboardingChecklist: z.array(onboardingChecklistItemSchema).optional(),
  softDelete: z.boolean().optional(),
});

export const organisationNotesSchema = z.object({
  internalNotes: z.string().trim().max(8000),
});

export const contactCreateSchema = z.object({
  fullName: z.string().trim().min(2, "Contact name is required.").max(120),
  email: z.string().trim().email("Enter a valid contact email."),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  isPrimary: z.boolean().default(false),
});

export const contactUpdateSchema = z.object({
  contactId: z.string().uuid(),
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  title: z.string().trim().max(120).nullable().optional(),
  isPrimary: z.boolean().optional(),
  softDelete: z.boolean().optional(),
});

export const inviteClientMemberSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  fullName: z.string().trim().min(2, "Full name is required.").max(120),
  timezone: z.string().trim().min(2).max(80).default("UTC"),
  membershipRole: z.string().trim().min(2).max(60).default("client_member"),
});

export const assignmentCreateSchema = z.object({
  profileId: z.string().uuid("Select a valid team member or contractor."),
  assignmentRole: z.enum(ASSIGNMENT_ROLES),
});

export const assignmentDeleteSchema = z.object({
  assignmentId: z.string().uuid(),
});

export const contractorApplicationUpdateSchema = z
  .object({
    status: z.enum(CONTRACTOR_APPLICATION_STATUSES).optional(),
    softDelete: z.boolean().optional(),
  })
  .refine(
    (data) => data.status !== undefined || data.softDelete === true,
    "Specify a status update or deletion flag."
  );

export const inviteContractorSchema = z.object({
  email: z.string().trim().email("Enter a valid contractor email."),
  fullName: z.string().trim().min(2, "Full name is required.").max(120),
  timezone: z.string().trim().min(2).max(80).default("UTC"),
  primaryTrack: z.enum(CONTRACTOR_TRACKS),
  skills: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  availability: z.string().trim().max(300).default(""),
  applicationId: z.string().uuid().optional(),
  hourlyRateMinor: z.number().int().min(0).max(10_000_000).nullable().default(null),
  currencyCode: z.enum(SUPPORTED_CURRENCIES).nullable().default("USD"),
  internalNotes: z.string().trim().max(4000).default(""),
});

export const updateContractorSchema = z.object({
  primaryTrack: z.enum(CONTRACTOR_TRACKS).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  availability: z.string().trim().max(300).optional(),
  agreementSigned: z.boolean().optional(),
  confidentialitySigned: z.boolean().optional(),
  status: z.enum(CONTRACTOR_STATUSES).optional(),
  softDelete: z.boolean().optional(),
});

export const contractorAdminRecordSchema = z.object({
  hourlyRateMinor: z.number().int().min(0).max(10_000_000).nullable(),
  currencyCode: z.enum(SUPPORTED_CURRENCIES).nullable(),
  internalNotes: z.string().trim().max(8000).default(""),
  mentoringNotes: z.string().trim().max(8000).default(""),
  performanceNotes: z.string().trim().max(8000).default(""),
});

export const contractorOffboardSchema = z.object({
  reason: z.string().trim().max(500).optional().or(z.literal("")),
});

export const contractorSelfProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  timezone: z.string().trim().min(2).max(80),
  skills: z.array(z.string().trim().min(1).max(60)).max(20),
  availability: z.string().trim().max(300),
});

export const portalProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required.").max(120),
  timezone: z.string().trim().min(2, "Timezone is required.").max(80),
});

export type LeadUpdateInput = z.infer<typeof leadUpdateSchema>;
export type ConvertLeadToClientInput = z.infer<typeof convertLeadToClientSchema>;
export type CreateOrganisationInput = z.infer<typeof createOrganisationSchema>;
export type UpdateOrganisationInput = z.infer<typeof updateOrganisationSchema>;
export type OrganisationNotesInput = z.infer<typeof organisationNotesSchema>;
export type ContactCreateInput = z.infer<typeof contactCreateSchema>;
export type ContactUpdateInput = z.infer<typeof contactUpdateSchema>;
export type InviteClientMemberInput = z.infer<typeof inviteClientMemberSchema>;
export type AssignmentCreateInput = z.infer<typeof assignmentCreateSchema>;
export type ContractorApplicationUpdateInput = z.infer<
  typeof contractorApplicationUpdateSchema
>;
export type InviteContractorInput = z.infer<typeof inviteContractorSchema>;
export type UpdateContractorInput = z.infer<typeof updateContractorSchema>;
export type ContractorAdminRecordInput = z.infer<typeof contractorAdminRecordSchema>;
export type ContractorOffboardInput = z.infer<typeof contractorOffboardSchema>;
export type ContractorSelfProfileInput = z.infer<typeof contractorSelfProfileSchema>;
export type PortalProfileUpdateInput = z.infer<typeof portalProfileUpdateSchema>;

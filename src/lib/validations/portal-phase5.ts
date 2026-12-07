import { z } from "zod";
import { SUPPORTED_CURRENCIES, type CurrencyCode } from "@/lib/formatters";

export const GRANT_STAGES = [
  "research",
  "eligibility",
  "drafting",
  "review",
  "submitted",
  "awarded",
  "declined",
] as const;
export type GrantStage = (typeof GRANT_STAGES)[number];

export const GRANT_RISK_SEVERITIES = ["low", "medium", "high"] as const;
export type GrantRiskSeverity = (typeof GRANT_RISK_SEVERITIES)[number];

export const TIME_ENTRY_STATUSES = [
  "draft",
  "submitted",
  "approved",
  "rejected",
] as const;
export type TimeEntryStatus = (typeof TIME_ENTRY_STATUSES)[number];

export const INVOICE_STATUSES = [
  "draft",
  "sent",
  "paid",
  "overdue",
  "void",
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYOUT_STATUSES = [
  "pending",
  "approved",
  "paid",
  "cancelled",
] as const;
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const REPORT_TYPES = ["deadlines", "hours", "grants"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

const CURRENCY_ENUM = z.enum(SUPPORTED_CURRENCIES);
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Prevents accidental storage of credit/debit card numbers or IBANs inside free-text reference notes (Brief §9).
 */
export function containsSensitiveAccountOrCardPattern(rawValue: string): boolean {
  const trimmed = rawValue.trim();
  if (!trimmed) return false;
  // Standard 13-19 digit PAN grouped or continuous when formatted like a card number, or IBAN patterns
  const cardGroupedPattern = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{1,7}\b/;
  const ibanPattern = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,26}\b/i;
  return cardGroupedPattern.test(trimmed) || ibanPattern.test(trimmed);
}

const safeReferenceNoteSchema = z
  .string()
  .trim()
  .max(240, "Reference note must be 240 characters or fewer.")
  .refine((val) => !containsSensitiveAccountOrCardPattern(val), {
    message:
      "Do not enter card numbers, bank IBANs, or account numbers. Record confirmation codes or receipt IDs only.",
  });

export const grantEligibilityItemSchema = z.object({
  id: z.string().trim().min(1).max(64),
  requirement: z.string().trim().min(1, "Requirement text is required.").max(280),
  met: z.boolean().default(false),
  notes: z.string().trim().max(500).default(""),
});

export type GrantEligibilityItem = z.infer<typeof grantEligibilityItemSchema>;

export const grantRiskFlagSchema = z.object({
  id: z.string().trim().min(1).max(64),
  severity: z.enum(GRANT_RISK_SEVERITIES).default("medium"),
  title: z.string().trim().min(1, "Risk title is required.").max(180),
  detail: z.string().trim().max(800).default(""),
  resolved: z.boolean().default(false),
});

export type GrantRiskFlag = z.infer<typeof grantRiskFlagSchema>;

export function normalizeGrantEligibilityChecklist(raw: unknown): GrantEligibilityItem[] {
  if (!Array.isArray(raw)) return [];
  const parsed: GrantEligibilityItem[] = [];
  for (const item of raw) {
    const res = grantEligibilityItemSchema.safeParse(item);
    if (res.success) parsed.push(res.data);
  }
  return parsed;
}

export function normalizeGrantRiskFlags(raw: unknown): GrantRiskFlag[] {
  if (!Array.isArray(raw)) return [];
  const parsed: GrantRiskFlag[] = [];
  for (const item of raw) {
    const res = grantRiskFlagSchema.safeParse(item);
    if (res.success) parsed.push(res.data);
  }
  return parsed;
}

export const DEFAULT_GRANT_ELIGIBILITY_ITEMS: GrantEligibilityItem[] = [
  {
    id: "elig-registration",
    requirement: "Active nonprofit / NGO registration matches funder geographic rules",
    met: false,
    notes: "",
  },
  {
    id: "elig-budget-tier",
    requirement: "Organisation annual budget & governance structure meet funder criteria",
    met: false,
    notes: "",
  },
  {
    id: "elig-statements",
    requirement: "Current financial statements and board roster ready for attachment",
    met: false,
    notes: "",
  },
];

export const createGrantSchema = z.object({
  organisationId: z.string().uuid("Select a client organisation."),
  funderName: z.string().trim().min(2, "Funder name is required.").max(160),
  opportunityTitle: z.string().trim().min(2, "Grant opportunity title is required.").max(200),
  amountMinor: z.number().int().min(0).max(9_000_000_000_000).nullable().default(null),
  currencyCode: CURRENCY_ENUM.default("USD"),
  deadlineAt: z.string().trim().nullable().optional(),
  nextReportAt: z.string().trim().nullable().optional(),
  stage: z.enum(GRANT_STAGES).default("research"),
  leadWriterId: z.string().uuid().nullable().optional(),
  programNotes: z.string().trim().max(4000).default(""),
  submissionReference: z.string().trim().max(160).default(""),
  eligibilityChecklist: z.array(grantEligibilityItemSchema).max(30).optional(),
  riskFlags: z.array(grantRiskFlagSchema).max(30).optional(),
});

export type CreateGrantInput = z.infer<typeof createGrantSchema>;

export const updateGrantSchema = z.object({
  funderName: z.string().trim().min(2).max(160).optional(),
  opportunityTitle: z.string().trim().min(2).max(200).optional(),
  amountMinor: z.number().int().min(0).max(9_000_000_000_000).nullable().optional(),
  currencyCode: CURRENCY_ENUM.optional(),
  deadlineAt: z.string().trim().nullable().optional(),
  nextReportAt: z.string().trim().nullable().optional(),
  stage: z.enum(GRANT_STAGES).optional(),
  leadWriterId: z.string().uuid().nullable().optional(),
  programNotes: z.string().trim().max(4000).optional(),
  submissionReference: z.string().trim().max(160).optional(),
  eligibilityChecklist: z.array(grantEligibilityItemSchema).max(30).optional(),
  riskFlags: z.array(grantRiskFlagSchema).max(30).optional(),
  softDelete: z.boolean().optional(),
});

export type UpdateGrantInput = z.infer<typeof updateGrantSchema>;

export const createGrantEvidenceSchema = z.object({
  claimText: z.string().trim().min(3, "Enter the supporting claim or metric.").max(2000),
  sourceReference: z.string().trim().min(2, "Enter a clear source reference.").max(300),
  documentId: z.string().uuid("Select a valid document.").nullable().optional(),
});

export type CreateGrantEvidenceInput = z.infer<typeof createGrantEvidenceSchema>;

export const updateGrantEvidenceSchema = z.object({
  claimText: z.string().trim().min(3).max(2000).optional(),
  sourceReference: z.string().trim().min(2).max(300).optional(),
  documentId: z.string().uuid().nullable().optional(),
  softDelete: z.boolean().optional(),
});

export type UpdateGrantEvidenceInput = z.infer<typeof updateGrantEvidenceSchema>;

export const createTimeEntrySchema = z.object({
  organisationId: z.string().uuid("Select a client organisation."),
  taskId: z.string().uuid("Select a valid task.").nullable().optional(),
  contractorProfileId: z.string().uuid().optional(),
  workDate: z
    .string()
    .trim()
    .regex(DATE_ONLY_REGEX, "Work date must use YYYY-MM-DD format."),
  durationMinutes: z
    .number()
    .int("Duration must be whole minutes.")
    .min(1, "Duration must be at least 1 minute.")
    .max(1440, "Duration cannot exceed 1,440 minutes (24 hours) per entry."),
  notes: z.string().trim().max(2000).default(""),
  status: z.enum(["draft", "submitted"]).default("draft"),
});

export type CreateTimeEntryInput = z.infer<typeof createTimeEntrySchema>;

export const updateTimeEntrySchema = z.object({
  taskId: z.string().uuid().nullable().optional(),
  workDate: z.string().trim().regex(DATE_ONLY_REGEX).optional(),
  durationMinutes: z.number().int().min(1).max(1440).optional(),
  notes: z.string().trim().max(2000).optional(),
  status: z.enum(TIME_ENTRY_STATUSES).optional(),
  reviewNotes: z.string().trim().max(1000).optional(),
  softDelete: z.boolean().optional(),
});

export type UpdateTimeEntryInput = z.infer<typeof updateTimeEntrySchema>;

export const invoiceLineItemSchema = z.object({
  description: z.string().trim().min(2, "Line item description is required.").max(300),
  quantityHundredths: z
    .number()
    .int("Quantity must be an integer in hundredths (e.g. 150 for 1.50).")
    .min(1, "Quantity must be greater than zero.")
    .max(10_000_000),
  unitAmountMinor: z
    .number()
    .int("Unit amount must be an integer minor unit.")
    .min(0, "Unit amount cannot be negative.")
    .max(9_000_000_000_000),
});

export type InvoiceLineItemInput = z.infer<typeof invoiceLineItemSchema>;

export const createInvoiceSchema = z.object({
  organisationId: z.string().uuid("Select a client organisation."),
  invoiceNumber: z
    .string()
    .trim()
    .min(3, "Invoice number is required (e.g. INV-2026-001).")
    .max(60)
    .regex(/^[A-Za-z0-9._-]+$/, "Invoice number may contain only letters, digits, ., _, or -."),
  currencyCode: CURRENCY_ENUM,
  status: z.enum(["draft", "sent"]).default("draft"),
  dueAt: z.string().trim().nullable().optional(),
  notes: z.string().trim().max(2000).default(""),
  items: z.array(invoiceLineItemSchema).min(1, "Add at least one invoice line item.").max(50),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

export const updateInvoiceSchema = z.object({
  status: z.enum(INVOICE_STATUSES).optional(),
  currencyCode: CURRENCY_ENUM.optional(),
  dueAt: z.string().trim().nullable().optional(),
  notes: z.string().trim().max(2000).optional(),
  paymentReference: safeReferenceNoteSchema.optional(),
  items: z.array(invoiceLineItemSchema).min(1).max(50).optional(),
  softDelete: z.boolean().optional(),
});

export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;

export const createPayoutSchema = z.object({
  contractorProfileId: z.string().uuid("Select a contractor."),
  currencyCode: CURRENCY_ENUM,
  amountMinor: z
    .number()
    .int("Payout amount must be whole minor units.")
    .min(0)
    .max(9_000_000_000_000)
    .optional(),
  periodStart: z.string().trim().regex(DATE_ONLY_REGEX).nullable().optional(),
  periodEnd: z.string().trim().regex(DATE_ONLY_REGEX).nullable().optional(),
  status: z.enum(["pending", "approved", "paid"]).default("pending"),
  referenceNote: safeReferenceNoteSchema.default(""),
  timeEntryIds: z.array(z.string().uuid()).max(500).default([]),
});

export type CreatePayoutInput = z.infer<typeof createPayoutSchema>;

export const updatePayoutSchema = z.object({
  status: z.enum(PAYOUT_STATUSES).optional(),
  referenceNote: safeReferenceNoteSchema.optional(),
  softDelete: z.boolean().optional(),
});

export type UpdatePayoutInput = z.infer<typeof updatePayoutSchema>;

/**
 * Exact BigInt minor-unit calculation for line items (`quantityHundredths / 100 * unitAmountMinor`)
 * avoiding IEEE-754 floating-point drift.
 */
export function calculateInvoiceLineTotalMinor(
  quantityHundredths: number,
  unitAmountMinor: number
): number {
  const q = BigInt(Math.trunc(quantityHundredths));
  const u = BigInt(Math.trunc(unitAmountMinor));
  const product = q * u;
  const rounded = (product + BigInt(50)) / BigInt(100);
  const asNumber = Number(rounded);
  if (!Number.isSafeInteger(asNumber)) {
    throw new Error("Invoice line total exceeds safe integer limit.");
  }
  return asNumber;
}

export function calculateInvoiceTotals(items: readonly InvoiceLineItemInput[]): {
  lineTotalsMinor: number[];
  subtotalMinor: number;
  totalMinor: number;
} {
  let subtotalBig = BigInt(0);
  const lineTotalsMinor: number[] = [];

  for (const item of items) {
    const lineMinor = calculateInvoiceLineTotalMinor(
      item.quantityHundredths,
      item.unitAmountMinor
    );
    lineTotalsMinor.push(lineMinor);
    subtotalBig += BigInt(lineMinor);
  }

  const subtotalMinor = Number(subtotalBig);
  if (!Number.isSafeInteger(subtotalMinor)) {
    throw new Error("Invoice subtotal exceeds safe integer limit.");
  }

  return {
    lineTotalsMinor,
    subtotalMinor,
    totalMinor: subtotalMinor,
  };
}

/**
 * Exact BigInt minor-unit payout estimate from approved minutes & hourly rate.
 */
export function calculatePayoutAmountMinor(
  totalMinutes: number,
  hourlyRateMinor: number
): number {
  if (totalMinutes <= 0 || hourlyRateMinor <= 0) return 0;
  const product = BigInt(Math.trunc(totalMinutes)) * BigInt(Math.trunc(hourlyRateMinor));
  const rounded = (product + BigInt(30)) / BigInt(60);
  const asNumber = Number(rounded);
  if (!Number.isSafeInteger(asNumber)) {
    throw new Error("Calculated payout amount exceeds safe integer limit.");
  }
  return asNumber;
}

/**
 * Parses decimal quantity input (e.g. "2.5" -> 250 hundredths) safely.
 */
export function parseDecimalToHundredths(rawInput: string): number | null {
  const cleaned = rawInput.trim().replace(/,/g, "");
  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [wholePart, fracPart = ""] = cleaned.split(".");
  const whole = Number.parseInt(wholePart!, 10);
  const frac = Number.parseInt(fracPart.padEnd(2, "0"), 10);
  const total = whole * 100 + frac;
  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

export function formatHundredths(quantityHundredths: number): string {
  return (quantityHundredths / 100).toFixed(2);
}

export function formatMinutesAsHours(totalMinutes: number): string {
  return (totalMinutes / 60).toFixed(2);
}

export function sumAmountsByCurrency<
  T extends { currency_code: CurrencyCode | string; amount_minor: number | null | undefined },
>(rows: readonly T[]): Record<CurrencyCode, number> {
  const totals: Record<CurrencyCode, number> = {
    USD: 0,
    CAD: 0,
    KES: 0,
  };

  for (const row of rows) {
    const minor = Number(row.amount_minor ?? 0);
    if (!Number.isFinite(minor) || minor < 0) continue;
    if (row.currency_code === "USD" || row.currency_code === "CAD" || row.currency_code === "KES") {
      totals[row.currency_code] += minor;
    }
  }

  return totals;
}

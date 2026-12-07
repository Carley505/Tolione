import { describe, expect, it } from "vitest";
import {
  formatDateInTimezone,
  formatMinorInputValue,
  formatMoneyMinor,
  normalizeStringList,
  parseMajorToMinor,
} from "@/lib/formatters";
import {
  assignmentCreateSchema,
  contractorAdminRecordSchema,
  convertLeadToClientSchema,
  createDefaultOnboardingChecklist,
  inviteContractorSchema,
  leadUpdateSchema,
  normalizeOnboardingChecklist,
  updateOrganisationSchema,
} from "@/lib/validations/portal-phase3";

describe("Phase 3 formatters and integer-minor money helpers", () => {
  it("parses decimal currency inputs into exact integer minor units without floating-point drift", () => {
    expect(parseMajorToMinor("85.50")).toBe(8550);
    expect(parseMajorToMinor("19.99")).toBe(1999);
    expect(parseMajorToMinor("1,250.5")).toBe(125050);
    expect(parseMajorToMinor("100")).toBe(10000);
    expect(parseMajorToMinor("")).toBeNull();
    expect(parseMajorToMinor("abc")).toBeNull();
    expect(parseMajorToMinor("-15.00")).toBeNull();
    expect(parseMajorToMinor("12.345")).toBeNull();
  });

  it("formats minor integer units back into input values and localized currency strings", () => {
    expect(formatMinorInputValue(8550)).toBe("85.50");
    expect(formatMinorInputValue(null)).toBe("");
    expect(formatMoneyMinor(8550, "USD")).toBe("$85.50");
    expect(formatMoneyMinor(120000, "KES")).toContain("1,200.00");
    expect(formatMoneyMinor(null, "CAD")).toBe("—");
  });

  it("normalizes comma-separated lists and formats UTC ISO timestamps safely in any timezone", () => {
    expect(
      normalizeStringList(" Grant writing, QuickBooks Online , grant writing, , Fund accounting ")
    ).toEqual(["Grant writing", "QuickBooks Online", "Fund accounting"]);

    expect(formatDateInTimezone("2026-06-15T14:30:00.000Z", "America/Toronto")).toContain(
      "2026"
    );
    expect(formatDateInTimezone("2026-06-15T14:30:00.000Z", "Invalid/Zone")).toContain(
      "2026"
    );
    expect(formatDateInTimezone(null, "UTC")).toBe("—");
  });
});

describe("Phase 3 Zod validation schemas and onboarding checklist normalization", () => {
  it("provides five default onboarding steps and falls back cleanly on invalid JSON", () => {
    const defaults = createDefaultOnboardingChecklist();
    expect(defaults).toHaveLength(5);
    expect(defaults.every((item) => item.completed === false)).toBe(true);

    const normalized = normalizeOnboardingChecklist([
      { id: "custom-1", label: "Confirm signing officer", completed: true, updatedAt: null },
    ]);
    expect(normalized).toHaveLength(1);
    expect(normalized[0]?.completed).toBe(true);

    expect(normalizeOnboardingChecklist("corrupt-payload")).toHaveLength(5);
  });

  it("validates lead stage updates and lead-to-client conversion payloads", () => {
    expect(leadUpdateSchema.safeParse({}).success).toBe(false);
    expect(leadUpdateSchema.safeParse({ stage: "proposal" }).success).toBe(true);

    const validConversion = convertLeadToClientSchema.safeParse({
      organisationName: "Fictional Harbor Hope Initiative",
      country: "Canada",
      timezone: "America/Toronto",
      fiscalYearEnd: "December 31",
      services: ["books", "grants"],
      internalNotes: "Discovery notes for kickoff.",
      contactName: "Amina TestLead",
      contactEmail: "amina@fictional-harbor.invalid",
      invitePrimaryContact: true,
    });
    expect(validConversion.success).toBe(true);

    const missingServices = convertLeadToClientSchema.safeParse({
      organisationName: "Fictional Harbor Hope Initiative",
      country: "Canada",
      timezone: "America/Toronto",
      services: [],
      contactName: "Amina TestLead",
      contactEmail: "amina@fictional-harbor.invalid",
    });
    expect(missingServices.success).toBe(false);
  });

  it("validates contractor invite, admin compensation records, assignments, and org updates", () => {
    expect(
      inviteContractorSchema.safeParse({
        email: "ctr@fictional-test.invalid",
        fullName: "Jordan Fictional",
        timezone: "Africa/Nairobi",
        primaryTrack: "grants",
        skills: ["Proposal design"],
        availability: "20 hrs/week",
        hourlyRateMinor: 6500,
        currencyCode: "USD",
      }).success
    ).toBe(true);

    expect(
      contractorAdminRecordSchema.safeParse({
        hourlyRateMinor: -10,
        currencyCode: "USD",
      }).success
    ).toBe(false);

    expect(
      assignmentCreateSchema.safeParse({
        profileId: "not-a-uuid",
        assignmentRole: "contractor",
      }).success
    ).toBe(false);

    expect(
      updateOrganisationSchema.safeParse({
        status: "active",
        services: ["management"],
      }).success
    ).toBe(true);
  });
});

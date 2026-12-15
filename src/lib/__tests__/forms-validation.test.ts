import { describe, expect, it } from "vitest";
import {
  contractorApplicationSchema,
  discoveryCallSchema,
  getAnnualBudgetLabel,
  parseSkillsList,
} from "@/lib/validations/forms";

describe("discoveryCallSchema", () => {
  const validLead = {
    contactName: "Grace Wanjiku",
    organisationName: "Harbor Community Kitchen",
    email: "grace@harbor-example.org",
    phone: "+1 555 010 2030",
    country: "United States",
    timezone: "EST",
    organisationType: "nonprofit" as const,
    servicesInterested: ["books" as const, "grants" as const],
    message:
      "We need monthly QuickBooks reconciliations and grant pipeline support ahead of Q2.",
    consentAccepted: true as const,
  };

  it("accepts a valid discovery-call request", () => {
    const parsed = discoveryCallSchema.safeParse(validLead);
    expect(parsed.success).toBe(true);
  });

  it("accepts optional annual budget ranges and formats labels", () => {
    const withBudget = discoveryCallSchema.safeParse({
      ...validLead,
      annualBudgetRange: "100k_to_500k" as const,
    });
    expect(withBudget.success).toBe(true);
    expect(getAnnualBudgetLabel("100k_to_500k")).toBe("$100K–$500K");
    expect(getAnnualBudgetLabel("")).toBeUndefined();

    const badBudget = discoveryCallSchema.safeParse({
      ...validLead,
      annualBudgetRange: "invalid_range",
    });
    expect(badBudget.success).toBe(false);
  });

  it("requires at least one selected service and consent", () => {
    const missingService = discoveryCallSchema.safeParse({
      ...validLead,
      servicesInterested: [],
      consentAccepted: false,
    });
    expect(missingService.success).toBe(false);
    if (!missingService.success) {
      const flat = missingService.error.flatten().fieldErrors;
      expect(flat.servicesInterested).toBeDefined();
      expect(flat.consentAccepted).toBeDefined();
    }
  });

  it("rejects invalid emails and short messages", () => {
    const invalid = discoveryCallSchema.safeParse({
      ...validLead,
      email: "not-an-email",
      message: "Hi",
    });
    expect(invalid.success).toBe(false);
  });
});

describe("contractorApplicationSchema", () => {
  const validApp = {
    fullName: "Samuel Otieno",
    email: "samuel@example.org",
    phone: "+254 700 000 000",
    country: "Kenya",
    timezone: "EAT",
    primaryTrack: "bookkeeping" as const,
    yearsExperience: "2 years",
    skillsText: "QuickBooks Online, Bank reconciliations, Fund accounting",
    availability: "20_to_30" as const,
    portfolioUrl: "https://example.org/profile",
    coverNote:
      "Experienced junior bookkeeper eager to support nonprofit reconciliations and grow through peer mentoring.",
    consentAccepted: true as const,
  };

  it("accepts a valid contractor application", () => {
    const parsed = contractorApplicationSchema.safeParse(validApp);
    expect(parsed.success).toBe(true);
  });

  it("rejects unsafe portfolio URLs", () => {
    const badUrl = contractorApplicationSchema.safeParse({
      ...validApp,
      portfolioUrl: "javascript:alert(1)",
    });
    expect(badUrl.success).toBe(false);
  });

  it("parses comma-separated skills cleanly", () => {
    expect(
      parseSkillsList(" QuickBooks Online , , Excel, Grant budgets ")
    ).toEqual(["QuickBooks Online", "Excel", "Grant budgets"]);
    expect(parseSkillsList("")).toEqual([]);
  });
});

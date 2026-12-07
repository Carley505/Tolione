import { describe, expect, it } from "vitest";
import { sanitizeCsvCell } from "@/lib/portal/phase4-governance";
import {
  calculateInvoiceLineTotalMinor,
  calculateInvoiceTotals,
  calculatePayoutAmountMinor,
  containsSensitiveAccountOrCardPattern,
  createGrantSchema,
  createInvoiceSchema,
  createPayoutSchema,
  createTimeEntrySchema,
  formatMinutesAsHours,
  parseDecimalToHundredths,
  sumAmountsByCurrency,
} from "@/lib/validations/portal-phase5";

describe("Phase 5 validations & integer minor-unit calculations", () => {
  it("computes invoice line totals and subtotals with BigInt rounding precision", () => {
    expect(calculateInvoiceLineTotalMinor(150, 25000)).toBe(37500); // 1.50 * 250.00 = 375.00
    expect(calculateInvoiceLineTotalMinor(333, 1000)).toBe(3330); // 3.33 * 10.00 = 33.30
    expect(calculateInvoiceLineTotalMinor(50, 333)).toBe(167); // 0.50 * 3.33 = 1.665 -> 1.67

    const summary = calculateInvoiceTotals([
      {
        description: "Monthly close retainer",
        quantityHundredths: 100,
        unitAmountMinor: 150000,
      },
      {
        description: "Restricted grant budget review",
        quantityHundredths: 250,
        unitAmountMinor: 8500,
      },
    ]);

    expect(summary.lineTotalsMinor).toEqual([150000, 21250]);
    expect(summary.subtotalMinor).toBe(171250);
    expect(summary.totalMinor).toBe(171250);
  });

  it("computes contractor payouts accurately across USD, CAD, and KES", () => {
    expect(calculatePayoutAmountMinor(90, 4000)).toBe(6000); // 1.5 hrs * $40 = $60
    expect(calculatePayoutAmountMinor(45, 100000)).toBe(75000); // 0.75 hrs * KES 1000 = KES 750
    expect(calculatePayoutAmountMinor(0, 5000)).toBe(0);
    expect(formatMinutesAsHours(135)).toBe("2.25");
    expect(parseDecimalToHundredths("2.75")).toBe(275);
    expect(parseDecimalToHundredths("0")).toBeNull();
  });

  it("keeps multi-currency sums strictly isolated without cross-currency mixing", () => {
    const totals = sumAmountsByCurrency([
      { currency_code: "USD", amount_minor: 50000 },
      { currency_code: "CAD", amount_minor: 20000 },
      { currency_code: "KES", amount_minor: 3500000 },
      { currency_code: "USD", amount_minor: 10000 },
    ]);

    expect(totals).toEqual({
      USD: 60000,
      CAD: 20000,
      KES: 3500000,
    });
  });

  it("rejects card PAN and IBAN patterns inside payment reference notes while allowing normal receipts", () => {
    expect(containsSensitiveAccountOrCardPattern("4532 1234 5678 9010")).toBe(true);
    expect(containsSensitiveAccountOrCardPattern("DE89370400440532013000")).toBe(true);
    expect(containsSensitiveAccountOrCardPattern("MPESA-U89K23M1 / EFT-4491")).toBe(false);

    const badPayout = createPayoutSchema.safeParse({
      contractorProfileId: "00000000-0000-4000-8000-000000000010",
      currencyCode: "KES",
      amountMinor: 250000,
      referenceNote: "Card 4111-1111-1111-1111",
    });
    expect(badPayout.success).toBe(false);

    const goodPayout = createPayoutSchema.safeParse({
      contractorProfileId: "00000000-0000-4000-8000-000000000010",
      currencyCode: "KES",
      amountMinor: 250000,
      referenceNote: "MPESA-UB9012K",
    });
    expect(goodPayout.success).toBe(true);
  });

  it("enforces valid Zod bounds on grants, time entries, and invoices", () => {
    expect(
      createGrantSchema.safeParse({
        organisationId: "00000000-0000-4000-8000-000000000010",
        funderName: "Community Fund",
        opportunityTitle: "Capacity Grant",
        amountMinor: 1000000,
        currencyCode: "CAD",
        stage: "eligibility",
      }).success
    ).toBe(true);

    expect(
      createTimeEntrySchema.safeParse({
        organisationId: "00000000-0000-4000-8000-000000000010",
        workDate: "2026-12-07",
        durationMinutes: 1500, // exceeds 24h cap
        status: "submitted",
      }).success
    ).toBe(false);

    expect(
      createInvoiceSchema.safeParse({
        organisationId: "00000000-0000-4000-8000-000000000010",
        invoiceNumber: "INV-2026-001",
        currencyCode: "USD",
        items: [],
      }).success
    ).toBe(false);
  });

  it("neutralizes CSV spreadsheet formula prefixes cleanly", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe(`"'=CMD|' /C calc'!A0"`);
    expect(sanitizeCsvCell("+SUM(1,2)")).toBe(`"'+SUM(1,2)"`);
    expect(sanitizeCsvCell("Safe \"Value\"")).toBe(`"Safe ""Value"""`);
  });
});

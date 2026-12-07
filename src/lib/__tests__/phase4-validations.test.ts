import { describe, expect, it } from "vitest";
import { sanitizeCsvCell } from "@/lib/portal/phase4-governance";
import {
  buildStorageObjectPath,
  MAX_DOCUMENT_BYTES,
  sanitizeUploadFilename,
  validateUploadFile,
} from "@/lib/portal/phase4-storage";
import {
  computeNextRecurrenceDueDate,
  createCommentSchema,
  createEngagementSchema,
  createTaskSchema,
  createTemplateSchema,
  documentUploadMetaSchema,
  normalizeFolderPath,
} from "@/lib/validations/portal-phase4";

describe("Phase 4 recurrence math, storage validation, folder sanitization, and CSV safety", () => {
  it("computes weekly, monthly (with month-end clamping), and quarterly due dates cleanly", () => {
    expect(computeNextRecurrenceDueDate("2026-06-01T17:00:00.000Z", "weekly")).toBe(
      "2026-06-08T17:00:00.000Z"
    );
    expect(computeNextRecurrenceDueDate("2026-01-31T17:00:00.000Z", "monthly")).toBe(
      "2026-02-28T17:00:00.000Z"
    );
    expect(computeNextRecurrenceDueDate("2024-01-31T17:00:00.000Z", "monthly")).toBe(
      "2024-02-29T17:00:00.000Z"
    );
    expect(computeNextRecurrenceDueDate("2026-01-31T17:00:00.000Z", "quarterly")).toBe(
      "2026-04-30T17:00:00.000Z"
    );
  });

  it("sanitizes folder paths and upload filenames against traversal and special characters", () => {
    expect(normalizeFolderPath("/Grants/2026/Q1/Reports/Extra")).toBe(
      "/Grants/2026/Q1/Reports"
    );
    expect(normalizeFolderPath("../../secret\\tax")).toBe("/secret/tax");
    expect(normalizeFolderPath("")).toBe("/");
    expect(sanitizeUploadFilename("../../../June Statement (2026).pdf")).toBe(
      "June-Statement-2026.pdf"
    );
  });

  it("enforces file size, MIME allowlist, extension match, and safe object path structure", () => {
    expect(
      validateUploadFile({
        fileName: "empty.pdf",
        mimeType: "application/pdf",
        byteSize: 0,
      }).ok
    ).toBe(false);

    expect(
      validateUploadFile({
        fileName: "oversized.pdf",
        mimeType: "application/pdf",
        byteSize: MAX_DOCUMENT_BYTES + 1,
      }).ok
    ).toBe(false);

    expect(
      validateUploadFile({
        fileName: "script.svg",
        mimeType: "image/svg+xml",
        byteSize: 1024,
      }).ok
    ).toBe(false);

    expect(
      validateUploadFile({
        fileName: "spoof.exe",
        mimeType: "application/pdf",
        byteSize: 1024,
      }).ok
    ).toBe(false);

    const valid = validateUploadFile({
      fileName: "Monthly Pack.pdf",
      mimeType: "application/pdf",
      byteSize: 2048,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      const storagePath = buildStorageObjectPath({
        organisationId: "11111111-1111-4111-8111-111111111111",
        documentGroupId: "22222222-2222-4222-8222-222222222222",
        version: 2,
        safeFileName: valid.safeName,
      });
      expect(storagePath).toMatch(
        /^11111111-1111-4111-8111-111111111111\/22222222-2222-4222-8222-222222222222\/v2-[0-9a-f]{8}-Monthly-Pack\.pdf$/
      );
    }
  });

  it("protects CSV exports against spreadsheet formula injection", () => {
    expect(sanitizeCsvCell("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe(`"'+SUM(A1:A2)"`);
    expect(sanitizeCsvCell(`Quote "safe" value`)).toBe(`"Quote ""safe"" value"`);
  });

  it("validates Phase 4 Zod schemas", () => {
    expect(
      createTemplateSchema.safeParse({
        name: "Annual Audit",
        servicePillar: "management",
        defaultModel: "project",
        taskBlueprints: [{ title: "Request board minutes", offsetDays: 5 }],
      }).success
    ).toBe(true);

    expect(
      createEngagementSchema.safeParse({
        organisationId: "11111111-1111-4111-8111-111111111111",
        title: "FY26 Close",
        servicePillar: "books",
        engagementModel: "retainer",
      }).success
    ).toBe(true);

    expect(
      createTaskSchema.safeParse({
        organisationId: "11111111-1111-4111-8111-111111111111",
        title: "Close June ledger",
        recurrenceRule: "monthly",
        visibility: "internal",
      }).success
    ).toBe(true);

    expect(
      documentUploadMetaSchema.safeParse({
        organisationId: "11111111-1111-4111-8111-111111111111",
        title: "Signed Audit Engagement Letter",
        visibility: "client_shared",
      }).success
    ).toBe(true);

    expect(
      createCommentSchema.safeParse({
        organisationId: "11111111-1111-4111-8111-111111111111",
        entityType: "task",
        entityId: "22222222-2222-4222-8222-222222222222",
        body: "",
      }).success
    ).toBe(false);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { handlePublicFormSubmission } from "@/lib/forms/submit-handler";
import { createFormToken, resetRateLimitStore } from "@/lib/spam";
import { PersistenceConfigError } from "@/lib/supabase/server";
import { discoveryCallSchema } from "@/lib/validations/forms";

describe("handlePublicFormSubmission", () => {
  const issuedAt = 1_700_000_000_000;
  const submitAt = issuedAt + 4000;

  beforeEach(() => {
    process.env.FORM_SIGNING_SECRET = "unit-test-secret";
    resetRateLimitStore();
  });

  function buildRequest(body: unknown, ip = "203.0.113.10") {
    return new Request("http://localhost:3000/api/leads", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": ip,
      },
      body: JSON.stringify(body),
    });
  }

  function validBody(overrides: Record<string, unknown> = {}) {
    return {
      contactName: "Daniel Mwangi",
      organisationName: "Riverside Youth Initiative",
      email: "daniel@riverside-example.org",
      country: "Canada",
      organisationType: "nonprofit",
      servicesInterested: ["grants"],
      message: "Looking for help establishing a 2027 grant calendar and proposal templates.",
      consentAccepted: true,
      website: "",
      formToken: createFormToken(issuedAt),
      ...overrides,
    };
  }

  it("persists record and sends email for a valid request", async () => {
    const persist = vi.fn().mockResolvedValue({ id: "lead-uuid-123" });
    const sendEmail = vi.fn().mockResolvedValue({ sent: true });

    const res = await handlePublicFormSubmission({
      request: buildRequest(validBody()),
      rateLimitPrefix: "leads",
      schema: discoveryCallSchema,
      persist,
      sendEmail,
      nowMs: submitAt,
    });

    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json).toEqual({
      ok: true,
      id: "lead-uuid-123",
      emailSent: true,
      emailReason: undefined,
    });
    expect(persist).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("rejects spam honeypot submissions before database persistence", async () => {
    const persist = vi.fn();
    const sendEmail = vi.fn();

    const res = await handlePublicFormSubmission({
      request: buildRequest(validBody({ website: "http://spam.test" })),
      rateLimitPrefix: "leads",
      schema: discoveryCallSchema,
      persist,
      sendEmail,
      nowMs: submitAt,
    });

    expect(res.status).toBe(400);
    expect(persist).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("returns 503 when Supabase persistence is not configured", async () => {
    const persist = vi
      .fn()
      .mockRejectedValue(new PersistenceConfigError("Missing Supabase env"));
    const sendEmail = vi.fn();

    const res = await handlePublicFormSubmission({
      request: buildRequest(validBody()),
      rateLimitPrefix: "leads",
      schema: discoveryCallSchema,
      persist,
      sendEmail,
      nowMs: submitAt,
    });

    const json = await res.json();
    expect(res.status).toBe(503);
    expect(json.code).toBe("SERVICE_NOT_CONFIGURED");
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("preserves lead record even if email delivery fails", async () => {
    const persist = vi.fn().mockResolvedValue({ id: "lead-uuid-456" });
    const sendEmail = vi
      .fn()
      .mockResolvedValue({ sent: false, reason: "resend_not_configured" });

    const res = await handlePublicFormSubmission({
      request: buildRequest(validBody()),
      rateLimitPrefix: "leads",
      schema: discoveryCallSchema,
      persist,
      sendEmail,
      nowMs: submitAt,
    });

    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json).toEqual({
      ok: true,
      id: "lead-uuid-456",
      emailSent: false,
      emailReason: "resend_not_configured",
    });
  });
});

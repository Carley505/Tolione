import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  createFormToken,
  resetRateLimitStore,
  verifyFormSubmissionGuard,
} from "@/lib/spam";

describe("spam and rate-limit guards", () => {
  const originalSecret = process.env.FORM_SIGNING_SECRET;

  beforeEach(() => {
    process.env.FORM_SIGNING_SECRET = "test-signing-secret-32-chars-min";
    resetRateLimitStore();
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.FORM_SIGNING_SECRET;
    } else {
      process.env.FORM_SIGNING_SECRET = originalSecret;
    }
  });

  it("accepts a valid signed token after the minimum submit delay", () => {
    const issuedAt = 1_700_000_000_000;
    const token = createFormToken(issuedAt);
    const result = verifyFormSubmissionGuard(
      { honeypot: "", formToken: token },
      issuedAt + 2500
    );
    expect(result).toEqual({ ok: true });
  });

  it("rejects honeypot, rapid submission, and tampered signatures", () => {
    const issuedAt = 1_700_000_000_000;
    const token = createFormToken(issuedAt);

    expect(
      verifyFormSubmissionGuard(
        { honeypot: "https://spam.example", formToken: token },
        issuedAt + 3000
      )
    ).toEqual({ ok: false, reason: "spam_honeypot_triggered" });

    expect(
      verifyFormSubmissionGuard(
        { honeypot: "", formToken: token },
        issuedAt + 300
      )
    ).toEqual({ ok: false, reason: "submitted_too_quickly" });

    expect(
      verifyFormSubmissionGuard(
        { honeypot: "", formToken: `${issuedAt}.tampered` },
        issuedAt + 3000
      )
    ).toEqual({ ok: false, reason: "invalid_form_signature" });
  });

  it("enforces IP rate limit within window", () => {
    const now = 1_700_000_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(checkRateLimit("leads:127.0.0.1", { nowMs: now + i }).allowed).toBe(
        true
      );
    }
    const blocked = checkRateLimit("leads:127.0.0.1", { nowMs: now + 100 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});

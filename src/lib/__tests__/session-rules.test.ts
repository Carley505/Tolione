import { describe, expect, it } from "vitest";
import {
  formatPortalRoleLabel,
  isIdleSessionExpired,
  isMfaSatisfiedForRole,
  isPortalRole,
  isRoleRequiringMfa,
  parseActivityTimestamp,
  resolvePortalIdleTimeoutMinutes,
  sanitizePortalRedirectPath,
} from "@/lib/auth/session-rules";

describe("Portal session & authorization rules", () => {
  it("recognizes valid portal roles and rejects invalid ones", () => {
    expect(isPortalRole("admin")).toBe(true);
    expect(isPortalRole("staff")).toBe(true);
    expect(isPortalRole("contractor")).toBe(true);
    expect(isPortalRole("client")).toBe(true);
    expect(isPortalRole("superadmin")).toBe(false);
    expect(isPortalRole(null)).toBe(false);
  });

  it("enforces mandatory aal2 MFA only for admin and staff", () => {
    expect(isRoleRequiringMfa("admin")).toBe(true);
    expect(isRoleRequiringMfa("staff")).toBe(true);
    expect(isRoleRequiringMfa("contractor")).toBe(false);
    expect(isRoleRequiringMfa("client")).toBe(false);

    expect(isMfaSatisfiedForRole("admin", "aal1")).toBe(false);
    expect(isMfaSatisfiedForRole("admin", undefined)).toBe(false);
    expect(isMfaSatisfiedForRole("admin", "aal2")).toBe(true);

    expect(isMfaSatisfiedForRole("staff", "aal1")).toBe(false);
    expect(isMfaSatisfiedForRole("staff", "aal2")).toBe(true);

    expect(isMfaSatisfiedForRole("client", "aal1")).toBe(true);
    expect(isMfaSatisfiedForRole("contractor", "aal1")).toBe(true);
  });

  it("defaults idle timeout to 30 minutes and detects idle expiration cleanly", () => {
    expect(resolvePortalIdleTimeoutMinutes(undefined)).toBe(30);
    expect(resolvePortalIdleTimeoutMinutes("invalid")).toBe(30);
    expect(resolvePortalIdleTimeoutMinutes("-5")).toBe(30);
    expect(resolvePortalIdleTimeoutMinutes("45")).toBe(45);

    const now = 1_800_000_000_000;
    const within29Min = now - 29 * 60_000;
    const past31Min = now - 31 * 60_000;

    expect(isIdleSessionExpired(null, now, 30)).toBe(false);
    expect(isIdleSessionExpired(within29Min, now, 30)).toBe(false);
    expect(isIdleSessionExpired(past31Min, now, 30)).toBe(true);
    expect(parseActivityTimestamp(String(now))).toBe(now);
    expect(parseActivityTimestamp("not-a-number")).toBeNull();
  });

  it("sanitizes portal redirect targets to prevent open redirects", () => {
    expect(sanitizePortalRedirectPath("/portal")).toBe("/portal");
    expect(sanitizePortalRedirectPath("/portal/mfa")).toBe("/portal/mfa");
    expect(sanitizePortalRedirectPath("https://evil.example/phish")).toBe("/portal");
    expect(sanitizePortalRedirectPath("//evil.example")).toBe("/portal");
    expect(sanitizePortalRedirectPath("/\\evil.example")).toBe("/portal");
    expect(sanitizePortalRedirectPath("/contact")).toBe("/portal");
  });

  it("formats readable role labels", () => {
    expect(formatPortalRoleLabel("admin")).toBe("Admin");
    expect(formatPortalRoleLabel("staff")).toBe("Staff");
    expect(formatPortalRoleLabel("contractor")).toBe("Contractor");
    expect(formatPortalRoleLabel("client")).toBe("Client Member");
  });
});

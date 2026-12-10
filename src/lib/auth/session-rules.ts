export const PORTAL_ROLES = ["admin", "staff", "contractor", "client"] as const;

export type PortalRole = (typeof PORTAL_ROLES)[number];

export type AuthenticatorAssuranceLevel = "aal1" | "aal2";

export const PORTAL_PUBLIC_PATHS = new Set<string>([
  "/portal/login",
  "/portal/set-password",
]);

export const PORTAL_LAST_ACTIVITY_COOKIE = "tolione_portal_last_activity";

export const DEFAULT_PORTAL_IDLE_TIMEOUT_MINUTES = 30;

export function resolvePortalIdleTimeoutMinutes(
  rawValue: string | undefined = process.env.NEXT_PUBLIC_PORTAL_IDLE_TIMEOUT_MINUTES
): number {
  if (!rawValue) {
    return DEFAULT_PORTAL_IDLE_TIMEOUT_MINUTES;
  }
  const parsed = Number.parseInt(rawValue.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1440) {
    return DEFAULT_PORTAL_IDLE_TIMEOUT_MINUTES;
  }
  return parsed;
}

export function isIdleSessionExpired(
  lastActivityEpochMs: number | null,
  nowEpochMs: number,
  timeoutMinutes: number = resolvePortalIdleTimeoutMinutes()
): boolean {
  if (lastActivityEpochMs === null || !Number.isFinite(lastActivityEpochMs)) {
    return false;
  }
  if (lastActivityEpochMs <= 0 || lastActivityEpochMs > nowEpochMs + 60_000) {
    return false;
  }
  return nowEpochMs - lastActivityEpochMs > timeoutMinutes * 60_000;
}

export function parseActivityTimestamp(rawCookieValue: string | undefined): number | null {
  if (!rawCookieValue) {
    return null;
  }
  const parsed = Number.parseInt(rawCookieValue.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function isPortalRole(value: unknown): value is PortalRole {
  return typeof value === "string" && (PORTAL_ROLES as readonly string[]).includes(value);
}

export function isRoleRequiringMfa(role: PortalRole): boolean {
  return role === "admin" || role === "staff";
}

export function isMfaSatisfiedForRole(
  role: PortalRole,
  aal: string | null | undefined
): boolean {
  if (!isRoleRequiringMfa(role)) {
    return true;
  }
  return aal === "aal2";
}

export function sanitizePortalRedirectPath(
  nextPath: string | null | undefined,
  fallback = "/portal"
): string {
  if (!nextPath) {
    return fallback;
  }
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/portal") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.includes("://")
  ) {
    return fallback;
  }
  return trimmed;
}

export function formatPortalRoleLabel(role: PortalRole): string {
  switch (role) {
    case "admin":
      return "Admin";
    case "staff":
      return "Staff";
    case "contractor":
      return "Contractor";
    case "client":
      return "Client Member";
  }
}

const SAFE_HOST_HEADER_REGEX = /^[a-z0-9.-]+(?::\d{1,5})?$/i;

/**
 * Resolves the external request origin from proxy/Host headers so redirects inside
 * Next.js standalone or proxied servers stay on the exact origin the browser requested
 * (preventing localhost vs 127.0.0.1 mismatches under CSP `form-action 'self'`).
 */
export function resolveRequestOrigin(request: {
  url: string;
  headers: Pick<Headers, "get">;
}): string {
  const url = new URL(request.url);
  const rawHost =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.split(",")[0]?.trim();

  if (!rawHost || !SAFE_HOST_HEADER_REGEX.test(rawHost)) {
    return url.origin;
  }

  const rawProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const proto =
    rawProto === "http" || rawProto === "https"
      ? `${rawProto}:`
      : url.protocol || "https:";

  return `${proto}//${rawHost}`;
}

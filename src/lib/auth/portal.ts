import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  PORTAL_LAST_ACTIVITY_COOKIE,
  type AuthenticatorAssuranceLevel,
  type PortalRole,
  isIdleSessionExpired,
  isMfaSatisfiedForRole,
  isPortalRole,
  isRoleRequiringMfa,
  parseActivityTimestamp,
  resolvePortalIdleTimeoutMinutes,
} from "@/lib/auth/session-rules";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { createPortalServerClient } from "@/lib/supabase/ssr";

export interface PortalProfile {
  id: string;
  email: string;
  full_name: string;
  role: PortalRole;
  timezone: string;
  is_active: boolean;
  offboarded_at: string | null;
  deleted_at: string | null;
}

export type PortalSessionState =
  | { status: "unauthenticated" }
  | { status: "offboarded"; userId: string; email: string | null }
  | {
      status: "authenticated";
      supabase: SupabaseClient;
      user: { id: string; email: string | null };
      profile: PortalProfile;
      aal: AuthenticatorAssuranceLevel;
      nextLevel: AuthenticatorAssuranceLevel;
      requiresMfa: boolean;
      mfaSatisfied: boolean;
    };

export interface PortalDashboardSummary {
  organisations: Array<{
    id: string;
    name: string;
    country: string;
    timezone: string;
    status: string;
  }>;
  assignmentsCount: number;
  membershipsCount: number;
}

export interface AuditEventInput {
  actorId: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export function extractClientIp(headerStore: Pick<Headers, "get">): string | null {
  const forwardedFor = headerStore.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headerStore.get("x-real-ip")?.trim();
  return realIp || null;
}

export async function recordAuditEvent(input: AuditEventInput): Promise<void> {
  try {
    const adminClient = getSupabaseServiceClient();
    const { error } = await adminClient.from("audit_log").insert({
      actor_id: input.actorId,
      actor_role: input.actorRole,
      action: input.action,
      entity_type: input.entityType,
      entity_id: input.entityId ?? null,
      metadata: input.metadata ?? {},
      ip_address: input.ipAddress ?? null,
    });
    if (error) {
      console.error("Failed to record audit log entry:", error.message);
    }
  } catch (err) {
    console.error(
      "Audit logging error:",
      err instanceof Error ? err.message : "Unknown error"
    );
  }
}

export async function getActivePortalProfileByUserId(
  userId: string
): Promise<{ profile: PortalProfile | null; isOffboarded: boolean }> {
  const serviceClient = getSupabaseServiceClient();
  const { data, error } = await serviceClient
    .from("profiles")
    .select(
      "id, email, full_name, role, timezone, is_active, offboarded_at, deleted_at"
    )
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) {
    return { profile: null, isOffboarded: true };
  }

  if (
    !data.is_active ||
    data.offboarded_at !== null ||
    data.deleted_at !== null ||
    !isPortalRole(data.role)
  ) {
    return { profile: null, isOffboarded: true };
  }

  return {
    profile: {
      id: data.id,
      email: data.email,
      full_name: data.full_name,
      role: data.role,
      timezone: data.timezone,
      is_active: data.is_active,
      offboarded_at: data.offboarded_at,
      deleted_at: data.deleted_at,
    },
    isOffboarded: false,
  };
}

export async function getPortalSessionContext(): Promise<PortalSessionState> {
  await io();
  const supabase = await createPortalServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { status: "unauthenticated" };
  }

  const { profile, isOffboarded } = await getActivePortalProfileByUserId(user.id);

  if (!profile || isOffboarded) {
    const headerStore = await headers();
    await supabase.auth.signOut();
    await recordAuditEvent({
      actorId: null,
      actorRole: null,
      action: "portal_inactive_access_blocked",
      entityType: "auth_session",
      entityId: user.id,
      metadata: { reason: "missing_or_offboarded_profile" },
      ipAddress: extractClientIp(headerStore),
    });
    return {
      status: "offboarded",
      userId: user.id,
      email: user.email ?? null,
    };
  }

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const aal: AuthenticatorAssuranceLevel =
    aalData?.currentLevel === "aal2" ? "aal2" : "aal1";
  const nextLevel: AuthenticatorAssuranceLevel =
    aalData?.nextLevel === "aal2" ? "aal2" : "aal1";
  const requiresMfa = isRoleRequiringMfa(profile.role);
  const mfaSatisfied = isMfaSatisfiedForRole(profile.role, aal);

  return {
    status: "authenticated",
    supabase,
    user: { id: user.id, email: user.email ?? null },
    profile,
    aal,
    nextLevel,
    requiresMfa,
    mfaSatisfied,
  };
}

export async function requirePortalSession() {
  await io();
  const cookieStore = await cookies();
  const lastActivityMs = parseActivityTimestamp(
    cookieStore.get(PORTAL_LAST_ACTIVITY_COOKIE)?.value
  );
  const timeoutMinutes = resolvePortalIdleTimeoutMinutes();
  const nowMs = Date.now();

  const context = await getPortalSessionContext();

  if (context.status === "unauthenticated") {
    redirect("/portal/login");
  }

  if (context.status === "offboarded") {
    redirect("/portal/login?reason=account_inactive");
  }

  if (isIdleSessionExpired(lastActivityMs, nowMs, timeoutMinutes)) {
    const headerStore = await headers();
    await context.supabase.auth.signOut();
    await recordAuditEvent({
      actorId: context.profile.id,
      actorRole: context.profile.role,
      action: "portal_idle_timeout_signout",
      entityType: "auth_session",
      entityId: context.profile.id,
      metadata: { timeoutMinutes },
      ipAddress: extractClientIp(headerStore),
    });
    redirect("/portal/login?reason=idle_timeout");
  }

  if (!context.mfaSatisfied) {
    redirect("/portal/mfa");
  }

  return context;
}

export async function getPortalDashboardSummary(
  context: Extract<PortalSessionState, { status: "authenticated" }>
): Promise<PortalDashboardSummary> {
  const [{ data: orgs }, { count: assignmentsCount }, { count: membershipsCount }] =
    await Promise.all([
      context.supabase
        .from("organisations")
        .select("id, name, country, timezone, status")
        .order("name", { ascending: true }),
      context.supabase
        .from("assignments")
        .select("id", { count: "exact", head: true }),
      context.supabase
        .from("memberships")
        .select("id", { count: "exact", head: true }),
    ]);

  return {
    organisations: (orgs ?? []).map((org) => ({
      id: String(org.id),
      name: String(org.name),
      country: String(org.country),
      timezone: String(org.timezone),
      status: String(org.status),
    })),
    assignmentsCount: assignmentsCount ?? 0,
    membershipsCount: membershipsCount ?? 0,
  };
}

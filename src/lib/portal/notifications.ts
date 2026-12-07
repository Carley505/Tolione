import type { SupabaseClient } from "@supabase/supabase-js";
import type { PortalRole } from "@/lib/auth/session-rules";
import { sendPortalNotificationEmail } from "@/lib/email/resend";
import { getSiteUrl } from "@/lib/site-config";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export interface ParticipantLabel {
  id: string;
  fullName: string;
  role: PortalRole;
}

/**
 * Sends an in-app notification row (and optional link-only email) without exposing sensitive bodies.
 */
export async function emitPortalNotification(params: {
  recipientId: string;
  type: string;
  title: string;
  targetPath: string;
  origin?: string;
  sendEmail?: boolean;
}): Promise<void> {
  try {
    const serviceClient = getSupabaseServiceClient();
    await serviceClient.from("notifications").insert({
      recipient_id: params.recipientId,
      type: params.type,
      title: params.title,
      target_path: params.targetPath,
    });

    if (params.sendEmail) {
      const { data: profile } = await serviceClient
        .from("profiles")
        .select("email, full_name, is_active, offboarded_at, deleted_at")
        .eq("id", params.recipientId)
        .maybeSingle();

      if (
        profile &&
        profile.is_active &&
        !profile.offboarded_at &&
        !profile.deleted_at &&
        profile.email
      ) {
        const baseUrl = (params.origin?.trim() || getSiteUrl()).replace(/\/+$/, "");
        await sendPortalNotificationEmail({
          recipientEmail: String(profile.email),
          recipientName: String(profile.full_name || "Portal User"),
          title: params.title,
          targetUrl: `${baseUrl}${params.targetPath}`,
        });
      }
    }
  } catch (err) {
    console.error(
      "Notification emit skipped:",
      err instanceof Error ? err.message : "Unknown error"
    );
  }
}

/**
 * Resolves safe display names/roles (no emails/secrets) strictly for organisations
 * already proven visible under caller RLS.
 */
export async function loadAuthorizedOrgParticipants(
  callerSupabase: SupabaseClient,
  orgIds: string[]
): Promise<{
  byOrgId: Map<string, ParticipantLabel[]>;
  byProfileId: Map<string, ParticipantLabel>;
}> {
  const byOrgId = new Map<string, ParticipantLabel[]>();
  const byProfileId = new Map<string, ParticipantLabel>();

  if (orgIds.length === 0) {
    return { byOrgId, byProfileId };
  }

  // Verify which organisation IDs the caller is genuinely allowed to access under RLS.
  const { data: visibleOrgs } = await callerSupabase
    .from("organisations")
    .select("id")
    .in("id", orgIds)
    .is("deleted_at", null);

  const authorizedOrgIds = (visibleOrgs ?? []).map((o) => String(o.id));
  if (authorizedOrgIds.length === 0) {
    return { byOrgId, byProfileId };
  }

  const serviceClient = getSupabaseServiceClient();
  const [{ data: assignments }, { data: memberships }, { data: admins }] = await Promise.all([
    serviceClient
      .from("assignments")
      .select("organisation_id, profile_id")
      .in("organisation_id", authorizedOrgIds)
      .eq("is_active", true)
      .is("deleted_at", null),
    serviceClient
      .from("memberships")
      .select("organisation_id, profile_id")
      .in("organisation_id", authorizedOrgIds)
      .eq("is_active", true)
      .is("deleted_at", null),
    serviceClient
      .from("profiles")
      .select("id, full_name, role")
      .eq("role", "admin")
      .eq("is_active", true)
      .is("offboarded_at", null)
      .is("deleted_at", null),
  ]);

  const referencedIds = new Set<string>();
  for (const a of assignments ?? []) referencedIds.add(String(a.profile_id));
  for (const m of memberships ?? []) referencedIds.add(String(m.profile_id));
  for (const ad of admins ?? []) referencedIds.add(String(ad.id));

  if (referencedIds.size === 0) {
    return { byOrgId, byProfileId };
  }

  const { data: profiles } = await serviceClient
    .from("profiles")
    .select("id, full_name, role")
    .in("id", Array.from(referencedIds))
    .eq("is_active", true)
    .is("offboarded_at", null)
    .is("deleted_at", null)
    .order("full_name", { ascending: true });

  for (const p of profiles ?? []) {
    byProfileId.set(String(p.id), {
      id: String(p.id),
      fullName: String(p.full_name),
      role: p.role as PortalRole,
    });
  }

  const adminLabels = Array.from(byProfileId.values()).filter((p) => p.role === "admin");

  for (const orgId of authorizedOrgIds) {
    const orgSet = new Map<string, ParticipantLabel>();
    for (const ad of adminLabels) {
      orgSet.set(ad.id, ad);
    }
    for (const a of assignments ?? []) {
      if (String(a.organisation_id) !== orgId) continue;
      const p = byProfileId.get(String(a.profile_id));
      if (p) orgSet.set(p.id, p);
    }
    for (const m of memberships ?? []) {
      if (String(m.organisation_id) !== orgId) continue;
      const p = byProfileId.get(String(m.profile_id));
      if (p) orgSet.set(p.id, p);
    }
    byOrgId.set(
      orgId,
      Array.from(orgSet.values()).sort((a, b) => a.fullName.localeCompare(b.fullName))
    );
  }

  return { byOrgId, byProfileId };
}

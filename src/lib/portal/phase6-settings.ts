import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { InviteConflictError, provisionPortalUserInvite } from "@/lib/auth/invites";
import type { PortalRole } from "@/lib/auth/session-rules";
import { writeAuditEntry } from "@/lib/portal/audit";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import type {
  CreatePostInput,
  InviteTeamUserInput,
  PostCategory,
  PostKind,
  UpdatePortalUserInput,
  UpdatePostInput,
} from "@/lib/validations/portal-phase6";

export interface PortalDirectoryUserRow {
  id: string;
  email: string;
  full_name: string;
  role: PortalRole;
  timezone: string;
  is_active: boolean;
  offboarded_at: string | null;
  mfa_enrolled: boolean;
  assignments_count: number;
  memberships_count: number;
  last_sign_in_at: string | null;
  created_at: string;
}

export interface PortalCmsPostRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: PostCategory;
  kind: PostKind;
  reading_time: string;
  guide_document_note: string;
  body_markdown: string;
  published: boolean;
  published_at: string | null;
  updated_at: string;
}

export async function listPortalUsersDirectory(
  supabase: SupabaseClient,
  actor: PortalActor
): Promise<PortalDirectoryUserRow[]> {
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "User directory and role management require administrator privileges.",
      403
    );
  }

  const serviceClient = getSupabaseServiceClient();
  const [
    { data: profileRows, error: profErr },
    { data: assignmentRows },
    { data: membershipRows },
    authUsersRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, email, full_name, role, timezone, is_active, offboarded_at, created_at"
      )
      .is("deleted_at", null)
      .order("created_at", { ascending: true }),
    supabase
      .from("assignments")
      .select("profile_id")
      .eq("is_active", true)
      .is("deleted_at", null),
    supabase
      .from("memberships")
      .select("profile_id")
      .eq("is_active", true)
      .is("deleted_at", null),
    serviceClient.auth.admin.listUsers({ perPage: 500 }),
  ]);

  if (profErr) {
    throw new PortalActionError(`Failed reading portal users: ${profErr.message}`, 403);
  }

  const assignmentCounts = new Map<string, number>();
  for (const a of assignmentRows ?? []) {
    const id = String(a.profile_id);
    assignmentCounts.set(id, (assignmentCounts.get(id) ?? 0) + 1);
  }

  const membershipCounts = new Map<string, number>();
  for (const m of membershipRows ?? []) {
    const id = String(m.profile_id);
    membershipCounts.set(id, (membershipCounts.get(id) ?? 0) + 1);
  }

  const authInfoById = new Map<
    string,
    { mfaEnrolled: boolean; lastSignInAt: string | null }
  >();
  for (const authUser of authUsersRes.data?.users ?? []) {
    const factors = Array.isArray(authUser.factors) ? authUser.factors : [];
    const verifiedTotp = factors.some(
      (f) => f.factor_type === "totp" && f.status === "verified"
    );
    authInfoById.set(authUser.id, {
      mfaEnrolled: verifiedTotp,
      lastSignInAt: authUser.last_sign_in_at ?? null,
    });
  }

  return (profileRows ?? []).map((row) => {
    const id = String(row.id);
    const authMeta = authInfoById.get(id);
    return {
      id,
      email: String(row.email),
      full_name: String(row.full_name),
      role: row.role as PortalRole,
      timezone: String(row.timezone || "UTC"),
      is_active: Boolean(row.is_active),
      offboarded_at: row.offboarded_at ? String(row.offboarded_at) : null,
      mfa_enrolled: authMeta?.mfaEnrolled ?? false,
      assignments_count: assignmentCounts.get(id) ?? 0,
      memberships_count: membershipCounts.get(id) ?? 0,
      last_sign_in_at: authMeta?.lastSignInAt ?? null,
      created_at: String(row.created_at),
    };
  });
}

export async function inviteAdminOrStaffUser(params: {
  actor: PortalActor;
  input: InviteTeamUserInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { actor, input, origin, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Only administrators may invite Staff or Admin portal accounts.",
      403
    );
  }

  let invite;
  try {
    invite = await provisionPortalUserInvite({
      email: input.email,
      fullName: input.fullName,
      role: input.role,
      timezone: input.timezone,
      origin,
    });
  } catch (err) {
    if (err instanceof InviteConflictError) {
      throw new PortalActionError(err.message, 409);
    }
    throw new PortalActionError(
      err instanceof Error ? err.message : "Failed inviting team user.",
      400
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "portal_user_invited",
    entityType: "profile",
    entityId: invite.userId,
    metadata: {
      role: input.role,
      emailSent: invite.emailSent,
    },
    ipAddress,
  });

  return invite;
}

export async function updatePortalUserAccess(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  targetUserId: string;
  input: UpdatePortalUserInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, targetUserId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Only administrators can update user roles or access.",
      403
    );
  }

  const { data: target } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", targetUserId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!target) {
    throw new PortalActionError("User profile not found.", 404);
  }

  // Prevent locking out the sole remaining active Admin account
  const wouldRemoveAdminAccess =
    target.role === "admin" &&
    target.is_active &&
    (input.isActive === false || input.role === "staff");

  if (wouldRemoveAdminAccess) {
    const { count: activeAdminsCount } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("is_active", true)
      .is("offboarded_at", null)
      .is("deleted_at", null);

    if ((activeAdminsCount ?? 0) <= 1) {
      throw new PortalActionError(
        "Cannot deactivate or demote the last active administrator account.",
        409
      );
    }
  }

  if (input.role && (target.role === "contractor" || target.role === "client")) {
    throw new PortalActionError(
      "Contractor and client accounts cannot be promoted directly here; invite them under a dedicated team email.",
      409
    );
  }

  const nowIso = new Date().toISOString();
  const updates: Record<string, unknown> = {};
  if (input.fullName !== undefined) updates.full_name = input.fullName;
  if (input.timezone !== undefined) updates.timezone = input.timezone;
  if (input.role !== undefined) updates.role = input.role;
  if (input.isActive === false) {
    updates.is_active = false;
    updates.offboarded_at = nowIso;
  } else if (input.isActive === true) {
    updates.is_active = true;
    updates.offboarded_at = null;
  }

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No user updates supplied.", 400);
  }

  const { data: updated, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", targetUserId)
    .select("id, email, full_name, role, timezone, is_active, offboarded_at")
    .single();

  if (error || !updated) {
    throw new PortalActionError(`Failed updating user: ${error?.message ?? "Not found"}`, 400);
  }

  const serviceClient = getSupabaseServiceClient();
  if (input.isActive === false) {
    await Promise.all([
      serviceClient
        .from("assignments")
        .update({ is_active: false })
        .eq("profile_id", targetUserId)
        .is("deleted_at", null),
      serviceClient
        .from("memberships")
        .update({ is_active: false })
        .eq("profile_id", targetUserId)
        .is("deleted_at", null),
      serviceClient.auth.admin.updateUserById(targetUserId, {
        ban_duration: "876000h",
      }),
      serviceClient.auth.admin.signOut(targetUserId),
    ]);
  } else if (input.isActive === true) {
    await serviceClient.auth.admin.updateUserById(targetUserId, {
      ban_duration: "none",
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action:
      input.isActive === false
        ? "portal_user_deactivated"
        : input.isActive === true
          ? "portal_user_reactivated"
          : "portal_user_updated",
    entityType: "profile",
    entityId: targetUserId,
    metadata: { updatedKeys: Object.keys(updates) },
    ipAddress,
  });

  return updated;
}

export async function listAdminPosts(
  supabase: SupabaseClient,
  actor: PortalActor
): Promise<PortalCmsPostRow[]> {
  if (actor.role !== "admin") {
    throw new PortalActionError("Content management is restricted to administrators.", 403);
  }

  const { data, error } = await supabase
    .from("posts")
    .select(
      "id, slug, title, summary, category, kind, reading_time, guide_document_note, body_markdown, published, published_at, updated_at"
    )
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new PortalActionError(`Failed reading resources/posts: ${error.message}`, 403);
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    summary: String(row.summary),
    category: row.category as PostCategory,
    kind: row.kind as PostKind,
    reading_time: String(row.reading_time || "4 min read"),
    guide_document_note: String(row.guide_document_note ?? ""),
    body_markdown: String(row.body_markdown ?? ""),
    published: Boolean(row.published),
    published_at: row.published_at ? String(row.published_at) : null,
    updated_at: String(row.updated_at),
  }));
}

function safeRevalidatePublicResources(slug?: string) {
  try {
    revalidateTag("resources", { expire: 0 });
    revalidatePath("/resources");
    if (slug) revalidatePath(`/resources/${slug}`);
    revalidatePath("/sitemap.xml");
  } catch {
    // Non-Next request context (e.g. direct Vitest invocation)
  }
}

export async function createPostRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreatePostInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can publish website resources.", 403);
  }

  const nowIso = new Date().toISOString();
  const { data: post, error } = await supabase
    .from("posts")
    .insert({
      slug: input.slug,
      title: input.title,
      summary: input.summary,
      category: input.category,
      kind: input.kind,
      reading_time: input.readingTime,
      guide_document_note: input.guideDocumentNote,
      body_markdown: input.bodyMarkdown,
      published: input.published,
      published_at: input.published ? nowIso : null,
      author_profile_id: actor.id,
    })
    .select(
      "id, slug, title, summary, category, kind, reading_time, guide_document_note, body_markdown, published, published_at, updated_at"
    )
    .single();

  if (error || !post) {
    if (error?.code === "23505") {
      throw new PortalActionError(`A resource with slug "${input.slug}" already exists.`, 409);
    }
    throw new PortalActionError(`Failed saving post: ${error?.message ?? "Access denied"}`, 400);
  }

  safeRevalidatePublicResources(post.slug);

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: post.published ? "post_published" : "post_created",
    entityType: "post",
    entityId: post.id,
    metadata: { slug: post.slug, category: post.category, published: post.published },
    ipAddress,
  });

  return post;
}

export async function updatePostRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  postId: string;
  input: UpdatePostInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, postId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can update website resources.", 403);
  }

  const { data: existing } = await supabase
    .from("posts")
    .select("id, slug, published, published_at")
    .eq("id", postId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    throw new PortalActionError("Resource post not found.", 404);
  }

  const nowIso = new Date().toISOString();
  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.summary !== undefined) updates.summary = input.summary;
  if (input.category !== undefined) updates.category = input.category;
  if (input.kind !== undefined) updates.kind = input.kind;
  if (input.readingTime !== undefined) updates.reading_time = input.readingTime;
  if (input.guideDocumentNote !== undefined)
    updates.guide_document_note = input.guideDocumentNote;
  if (input.bodyMarkdown !== undefined) updates.body_markdown = input.bodyMarkdown;
  if (input.published !== undefined) {
    updates.published = input.published;
    if (input.published && !existing.published_at) {
      updates.published_at = nowIso;
    }
  }
  if (input.softDelete) {
    updates.deleted_at = nowIso;
    updates.published = false;
  }

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No post updates supplied.", 400);
  }

  const { data: updated, error } = await supabase
    .from("posts")
    .update(updates)
    .eq("id", postId)
    .select(
      "id, slug, title, summary, category, kind, reading_time, guide_document_note, body_markdown, published, published_at, updated_at, deleted_at"
    )
    .single();

  if (error || !updated) {
    throw new PortalActionError(`Failed updating post: ${error?.message ?? "Not found"}`, 400);
  }

  safeRevalidatePublicResources(existing.slug);

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete ? "post_deleted" : "post_updated",
    entityType: "post",
    entityId: postId,
    metadata: { slug: existing.slug, updatedKeys: Object.keys(updates) },
    ipAddress,
  });

  return updated;
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { InviteConflictError, provisionPortalUserInvite } from "@/lib/auth/invites";
import { writeAuditEntry } from "@/lib/portal/audit";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import {
  createDefaultOnboardingChecklist,
  type AssignmentCreateInput,
  type ContactCreateInput,
  type ContactUpdateInput,
  type CreateOrganisationInput,
  type InviteClientMemberInput,
  type UpdateOrganisationInput,
} from "@/lib/validations/portal-phase3";

export async function createClientOrganisation(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreateOrganisationInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can create client organisations.", 403);
  }

  const { data: org, error } = await supabase
    .from("organisations")
    .insert({
      name: input.name,
      country: input.country,
      timezone: input.timezone,
      fiscal_year_end: input.fiscalYearEnd?.trim() || null,
      services: input.services,
      onboarding_checklist: createDefaultOnboardingChecklist(),
      status: input.status,
    })
    .select("id, name, country, timezone, status")
    .single();

  if (error || !org) {
    throw new PortalActionError(
      `Failed creating client organisation: ${error?.message ?? "No row returned"}`,
      400
    );
  }

  const notes = input.internalNotes?.trim() ?? "";
  if (notes) {
    await supabase.from("organisation_admin_notes").upsert(
      {
        organisation_id: org.id,
        internal_notes: notes,
      },
      { onConflict: "organisation_id" }
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "client_organisation_created",
    entityType: "organisation",
    entityId: org.id,
    metadata: { name: org.name, status: org.status },
    ipAddress,
  });

  return org;
}

export async function updateClientOrganisation(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  organisationId: string;
  input: UpdateOrganisationInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, organisationId, input, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError(
      "You do not have permission to modify client organisations.",
      403
    );
  }

  if (input.softDelete && actor.role !== "admin") {
    throw new PortalActionError("Only administrators can archive/delete clients.", 403);
  }

  const updates: Record<string, unknown> = {};
  if (input.name !== undefined) updates.name = input.name;
  if (input.country !== undefined) updates.country = input.country;
  if (input.timezone !== undefined) updates.timezone = input.timezone;
  if (input.fiscalYearEnd !== undefined) {
    updates.fiscal_year_end = input.fiscalYearEnd?.trim() || null;
  }
  if (input.services !== undefined) updates.services = input.services;
  if (input.status !== undefined) updates.status = input.status;
  if (input.onboardingChecklist !== undefined) {
    updates.onboarding_checklist = input.onboardingChecklist;
  }
  if (input.softDelete) {
    updates.deleted_at = new Date().toISOString();
  }

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No organisation changes supplied.", 400);
  }

  const { data, error } = await supabase
    .from("organisations")
    .update(updates)
    .eq("id", organisationId)
    .is("deleted_at", null)
    .select("id, name, country, timezone, fiscal_year_end, services, onboarding_checklist, status, updated_at")
    .maybeSingle();

  if (error) {
    throw new PortalActionError(`Failed updating client organisation: ${error.message}`, 400);
  }
  if (!data) {
    throw new PortalActionError("Client organisation not found or access denied.", 404);
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete
      ? "client_organisation_deleted"
      : "client_organisation_updated",
    entityType: "organisation",
    entityId: organisationId,
    metadata: { updatedKeys: Object.keys(updates) },
    ipAddress,
  });

  return data;
}

export async function upsertOrganisationAdminNotes(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  organisationId: string;
  internalNotes: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, organisationId, internalNotes, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError("Only admin or assigned staff can edit internal notes.", 403);
  }

  const { data, error } = await supabase
    .from("organisation_admin_notes")
    .upsert(
      {
        organisation_id: organisationId,
        internal_notes: internalNotes,
      },
      { onConflict: "organisation_id" }
    )
    .select("organisation_id, internal_notes, updated_at")
    .single();

  if (error || !data) {
    throw new PortalActionError(
      `Failed saving internal notes: ${error?.message ?? "Access denied"}`,
      error?.code === "42501" ? 403 : 400
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "client_internal_notes_updated",
    entityType: "organisation",
    entityId: organisationId,
    metadata: { characterCount: internalNotes.length },
    ipAddress,
  });

  return data;
}

export async function createOrganisationContact(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  organisationId: string;
  input: ContactCreateInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, organisationId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can manage organisation contacts.", 403);
  }

  if (input.isPrimary) {
    await supabase
      .from("contacts")
      .update({ is_primary: false })
      .eq("organisation_id", organisationId)
      .is("deleted_at", null);
  }

  const { data, error } = await supabase
    .from("contacts")
    .insert({
      organisation_id: organisationId,
      full_name: input.fullName,
      email: input.email.trim().toLowerCase(),
      phone: input.phone?.trim() || null,
      title: input.title?.trim() || null,
      is_primary: input.isPrimary,
    })
    .select("id, organisation_id, full_name, email, phone, title, is_primary")
    .single();

  if (error || !data) {
    throw new PortalActionError(
      `Failed adding contact: ${error?.message ?? "No row returned"}`,
      400
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "client_contact_created",
    entityType: "contact",
    entityId: data.id,
    metadata: { organisationId, isPrimary: data.is_primary },
    ipAddress,
  });

  return data;
}

export async function updateOrganisationContact(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  organisationId: string;
  input: ContactUpdateInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, organisationId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can manage organisation contacts.", 403);
  }

  if (input.isPrimary) {
    await supabase
      .from("contacts")
      .update({ is_primary: false })
      .eq("organisation_id", organisationId)
      .is("deleted_at", null);
  }

  const updates: Record<string, unknown> = {};
  if (input.fullName !== undefined) updates.full_name = input.fullName;
  if (input.email !== undefined) updates.email = input.email.trim().toLowerCase();
  if (input.phone !== undefined) updates.phone = input.phone?.trim() || null;
  if (input.title !== undefined) updates.title = input.title?.trim() || null;
  if (input.isPrimary !== undefined) updates.is_primary = input.isPrimary;
  if (input.softDelete) updates.deleted_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("contacts")
    .update(updates)
    .eq("id", input.contactId)
    .eq("organisation_id", organisationId)
    .is("deleted_at", null)
    .select("id, full_name, email, phone, title, is_primary, deleted_at")
    .maybeSingle();

  if (error) {
    throw new PortalActionError(`Failed updating contact: ${error.message}`, 400);
  }
  if (!data) {
    throw new PortalActionError("Contact not found.", 404);
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete ? "client_contact_deleted" : "client_contact_updated",
    entityType: "contact",
    entityId: input.contactId,
    metadata: { organisationId },
    ipAddress,
  });

  return data;
}

export async function inviteClientMember(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  organisationId: string;
  input: InviteClientMemberInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, organisationId, input, origin, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can invite client users.", 403);
  }

  const { data: org } = await supabase
    .from("organisations")
    .select("id, name")
    .eq("id", organisationId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!org) {
    throw new PortalActionError("Client organisation not found.", 404);
  }

  let invite;
  try {
    invite = await provisionPortalUserInvite({
      email: input.email,
      fullName: input.fullName,
      role: "client",
      timezone: input.timezone,
      organisationName: org.name,
      origin,
    });
  } catch (err) {
    if (err instanceof InviteConflictError) {
      throw new PortalActionError(err.message, 409);
    }
    throw new PortalActionError(
      err instanceof Error ? err.message : "Failed inviting client member.",
      400
    );
  }

  const serviceClient = getSupabaseServiceClient();
  const { data: membership, error: membershipError } = await serviceClient
    .from("memberships")
    .upsert(
      {
        profile_id: invite.userId,
        organisation_id: organisationId,
        membership_role: input.membershipRole,
        is_active: true,
        deleted_at: null,
      },
      { onConflict: "profile_id,organisation_id" }
    )
    .select("id, profile_id, organisation_id, membership_role, is_active")
    .single();

  if (membershipError || !membership) {
    throw new PortalActionError(
      `Failed linking client membership: ${membershipError?.message ?? "No row"}`,
      400
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "client_member_invited",
    entityType: "membership",
    entityId: membership.id,
    metadata: {
      organisationId,
      invitedUserId: invite.userId,
      emailSent: invite.emailSent,
    },
    ipAddress,
  });

  return { membership, invite };
}

export async function assignProfileToOrganisation(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  organisationId: string;
  input: AssignmentCreateInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, organisationId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can manage team assignments.", 403);
  }

  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("id, role, full_name, email, is_active, offboarded_at, deleted_at")
    .eq("id", input.profileId)
    .maybeSingle();

  if (
    !targetProfile ||
    !targetProfile.is_active ||
    targetProfile.offboarded_at !== null ||
    targetProfile.deleted_at !== null
  ) {
    throw new PortalActionError(
      "Target team member is inactive, offboarded, or not found.",
      400
    );
  }

  if (targetProfile.role !== "staff" && targetProfile.role !== "contractor") {
    throw new PortalActionError(
      "Only active staff or contractor accounts can be assigned to client work.",
      400
    );
  }

  if (input.assignmentRole === "staff" && targetProfile.role !== "staff") {
    throw new PortalActionError(
      "Only users with the 'staff' role can hold a staff assignment.",
      400
    );
  }
  if (input.assignmentRole === "contractor" && targetProfile.role !== "contractor") {
    throw new PortalActionError(
      "Only users with the 'contractor' role can hold a contractor assignment.",
      400
    );
  }

  const { data, error } = await supabase
    .from("assignments")
    .upsert(
      {
        profile_id: input.profileId,
        organisation_id: organisationId,
        assignment_role: input.assignmentRole,
        is_active: true,
        deleted_at: null,
      },
      { onConflict: "profile_id,organisation_id,assignment_role" }
    )
    .select("id, profile_id, organisation_id, assignment_role, is_active")
    .single();

  if (error || !data) {
    throw new PortalActionError(
      `Failed saving assignment: ${error?.message ?? "No row returned"}`,
      400
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "organisation_assignment_added",
    entityType: "assignment",
    entityId: data.id,
    metadata: {
      organisationId,
      profileId: input.profileId,
      assignmentRole: input.assignmentRole,
    },
    ipAddress,
  });

  return data;
}

export async function removeOrganisationAssignment(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  organisationId: string;
  assignmentId: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, organisationId, assignmentId, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can remove assignments.", 403);
  }

  const { data, error } = await supabase
    .from("assignments")
    .update({
      is_active: false,
      deleted_at: new Date().toISOString(),
    })
    .eq("id", assignmentId)
    .eq("organisation_id", organisationId)
    .is("deleted_at", null)
    .select("id, profile_id, assignment_role")
    .maybeSingle();

  if (error) {
    throw new PortalActionError(`Failed removing assignment: ${error.message}`, 400);
  }
  if (!data) {
    throw new PortalActionError("Assignment not found.", 404);
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "organisation_assignment_removed",
    entityType: "assignment",
    entityId: assignmentId,
    metadata: {
      organisationId,
      profileId: data.profile_id,
      assignmentRole: data.assignment_role,
    },
    ipAddress,
  });

  return data;
}

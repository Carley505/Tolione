import type { SupabaseClient } from "@supabase/supabase-js";
import { InviteConflictError, provisionPortalUserInvite } from "@/lib/auth/invites";
import type { PortalRole } from "@/lib/auth/session-rules";
import { writeAuditEntry } from "@/lib/portal/audit";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import {
  createDefaultOnboardingChecklist,
  type ConvertLeadToClientInput,
  type LeadUpdateInput,
} from "@/lib/validations/portal-phase3";

export interface PortalActor {
  id: string;
  role: PortalRole;
}

export async function updateLeadRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  leadId: string;
  input: LeadUpdateInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, leadId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can manage leads.", 403);
  }

  const updates: Record<string, unknown> = {};
  if (input.stage !== undefined) {
    updates.stage = input.stage;
  }
  if (input.softDelete) {
    updates.deleted_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("leads")
    .update(updates)
    .eq("id", leadId)
    .is("deleted_at", null)
    .select("id, stage, deleted_at, converted_organisation_id")
    .maybeSingle();

  if (error) {
    throw new PortalActionError(`Failed updating lead: ${error.message}`, 400);
  }
  if (!data) {
    throw new PortalActionError("Lead not found.", 404);
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete ? "lead_soft_deleted" : "lead_stage_updated",
    entityType: "lead",
    entityId: leadId,
    metadata: updates,
    ipAddress,
  });

  return data;
}

export async function convertLeadToClient(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  leadId: string;
  input: ConvertLeadToClientInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, leadId, input, origin, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can convert leads.", 403);
  }

  const { data: lead, error: leadFetchError } = await supabase
    .from("leads")
    .select("id, organisation_name, stage, converted_organisation_id")
    .eq("id", leadId)
    .is("deleted_at", null)
    .maybeSingle();

  if (leadFetchError) {
    throw new PortalActionError(`Failed reading lead: ${leadFetchError.message}`, 400);
  }
  if (!lead) {
    throw new PortalActionError("Lead not found.", 404);
  }
  if (lead.converted_organisation_id) {
    throw new PortalActionError(
      "This lead has already been converted into a client organisation.",
      409
    );
  }

  const nowIso = new Date().toISOString();
  const { data: org, error: orgError } = await supabase
    .from("organisations")
    .insert({
      name: input.organisationName,
      country: input.country,
      timezone: input.timezone,
      fiscal_year_end: input.fiscalYearEnd?.trim() || null,
      services: input.services,
      onboarding_checklist: createDefaultOnboardingChecklist(),
      status: "onboarding",
    })
    .select("id, name, status")
    .single();

  if (orgError || !org) {
    throw new PortalActionError(
      `Failed creating client organisation: ${orgError?.message ?? "No row returned"}`,
      400
    );
  }

  const trimmedNotes = input.internalNotes?.trim() ?? "";
  if (trimmedNotes) {
    const { error: noteError } = await supabase
      .from("organisation_admin_notes")
      .upsert(
        {
          organisation_id: org.id,
          internal_notes: trimmedNotes,
        },
        { onConflict: "organisation_id" }
      );
    if (noteError) {
      throw new PortalActionError(
        `Organisation created, but failed saving internal notes: ${noteError.message}`,
        400
      );
    }
  }

  const { error: contactError } = await supabase.from("contacts").insert({
    organisation_id: org.id,
    full_name: input.contactName,
    email: input.contactEmail.trim().toLowerCase(),
    phone: input.contactPhone?.trim() || null,
    title: input.contactTitle?.trim() || null,
    is_primary: true,
  });

  if (contactError) {
    throw new PortalActionError(
      `Organisation created, but failed adding primary contact: ${contactError.message}`,
      400
    );
  }

  let invite: {
    userId: string;
    inviteUrl: string;
    emailSent: boolean;
    emailReason?: string;
    isExistingAccount: boolean;
  } | null = null;

  if (input.invitePrimaryContact) {
    try {
      invite = await provisionPortalUserInvite({
        email: input.contactEmail,
        fullName: input.contactName,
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
        err instanceof Error ? err.message : "Failed inviting client contact.",
        400
      );
    }

    const serviceClient = getSupabaseServiceClient();
    const { error: membershipError } = await serviceClient.from("memberships").upsert(
      {
        profile_id: invite.userId,
        organisation_id: org.id,
        membership_role: "primary_contact",
        is_active: true,
        deleted_at: null,
      },
      { onConflict: "profile_id,organisation_id" }
    );

    if (membershipError) {
      throw new PortalActionError(
        `Failed linking client portal membership: ${membershipError.message}`,
        400
      );
    }
  }

  const { error: leadUpdateError } = await supabase
    .from("leads")
    .update({
      stage: "won",
      converted_organisation_id: org.id,
      converted_at: nowIso,
    })
    .eq("id", leadId);

  if (leadUpdateError) {
    throw new PortalActionError(
      `Organisation created, but failed updating lead conversion link: ${leadUpdateError.message}`,
      400
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "lead_converted_to_client",
    entityType: "organisation",
    entityId: org.id,
    metadata: {
      leadId,
      invitedPrimaryContact: input.invitePrimaryContact,
      inviteEmailSent: invite?.emailSent ?? false,
    },
    ipAddress,
  });

  return {
    organisationId: org.id,
    organisationName: org.name,
    invite,
  };
}

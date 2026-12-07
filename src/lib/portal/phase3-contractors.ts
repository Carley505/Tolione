import type { SupabaseClient } from "@supabase/supabase-js";
import { InviteConflictError, provisionPortalUserInvite } from "@/lib/auth/invites";
import { writeAuditEntry } from "@/lib/portal/audit";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import type {
  ContractorAdminRecordInput,
  ContractorApplicationUpdateInput,
  ContractorOffboardInput,
  ContractorSelfProfileInput,
  InviteContractorInput,
  PortalProfileUpdateInput,
  UpdateContractorInput,
} from "@/lib/validations/portal-phase3";

export async function updateContractorApplicationRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  applicationId: string;
  input: ContractorApplicationUpdateInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, applicationId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Only administrators can manage contractor applications.",
      403
    );
  }

  const updates: Record<string, unknown> = {};
  if (input.status !== undefined) updates.status = input.status;
  if (input.softDelete) updates.deleted_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("contractor_applications")
    .update(updates)
    .eq("id", applicationId)
    .is("deleted_at", null)
    .select("id, status, deleted_at, converted_contractor_id")
    .maybeSingle();

  if (error) {
    throw new PortalActionError(
      `Failed updating contractor application: ${error.message}`,
      400
    );
  }
  if (!data) {
    throw new PortalActionError("Contractor application not found.", 404);
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete
      ? "contractor_application_deleted"
      : "contractor_application_status_updated",
    entityType: "contractor_application",
    entityId: applicationId,
    metadata: updates,
    ipAddress,
  });

  return data;
}

export async function inviteAndOnboardContractor(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: InviteContractorInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, origin, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can invite contractors.", 403);
  }

  if (input.applicationId) {
    const { data: app, error: appErr } = await supabase
      .from("contractor_applications")
      .select("id, converted_contractor_id")
      .eq("id", input.applicationId)
      .is("deleted_at", null)
      .maybeSingle();

    if (appErr) {
      throw new PortalActionError(`Failed checking application: ${appErr.message}`, 400);
    }
    if (!app) {
      throw new PortalActionError("Contractor application not found.", 404);
    }
    if (app.converted_contractor_id) {
      throw new PortalActionError(
        "This contractor application has already been converted.",
        409
      );
    }
  }

  let invite;
  try {
    invite = await provisionPortalUserInvite({
      email: input.email,
      fullName: input.fullName,
      role: "contractor",
      timezone: input.timezone,
      origin,
    });
  } catch (err) {
    if (err instanceof InviteConflictError) {
      throw new PortalActionError(err.message, 409);
    }
    throw new PortalActionError(
      err instanceof Error ? err.message : "Failed inviting contractor.",
      400
    );
  }

  const { data: contractor, error: ctrErr } = await supabase
    .from("contractors")
    .upsert(
      {
        profile_id: invite.userId,
        primary_track: input.primaryTrack,
        skills: input.skills,
        availability: input.availability,
        status: "invited",
        deleted_at: null,
      },
      { onConflict: "profile_id" }
    )
    .select("id, profile_id, primary_track, status")
    .single();

  if (ctrErr || !contractor) {
    throw new PortalActionError(
      `Failed creating contractor record: ${ctrErr?.message ?? "No row returned"}`,
      400
    );
  }

  const { error: adminRecErr } = await supabase
    .from("contractor_admin_records")
    .upsert(
      {
        contractor_id: contractor.id,
        hourly_rate_minor: input.hourlyRateMinor,
        currency_code: input.hourlyRateMinor !== null ? (input.currencyCode ?? "USD") : input.currencyCode,
        internal_notes: input.internalNotes,
        deleted_at: null,
      },
      { onConflict: "contractor_id" }
    );

  if (adminRecErr) {
    throw new PortalActionError(
      `Contractor created, but failed saving admin rate record: ${adminRecErr.message}`,
      400
    );
  }

  if (input.applicationId) {
    const { error: linkErr } = await supabase
      .from("contractor_applications")
      .update({
        status: "accepted",
        converted_contractor_id: contractor.id,
        converted_at: new Date().toISOString(),
      })
      .eq("id", input.applicationId);

    if (linkErr) {
      throw new PortalActionError(
        `Contractor created, but failed updating application link: ${linkErr.message}`,
        400
      );
    }
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "contractor_invited",
    entityType: "contractor",
    entityId: contractor.id,
    metadata: {
      profileId: invite.userId,
      applicationId: input.applicationId ?? null,
      emailSent: invite.emailSent,
    },
    ipAddress,
  });

  return { contractor, invite };
}

export async function updateContractorRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  contractorId: string;
  input: UpdateContractorInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, contractorId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Only administrators can update contractor onboarding records.",
      403
    );
  }

  const updates: Record<string, unknown> = {};
  if (input.primaryTrack !== undefined) updates.primary_track = input.primaryTrack;
  if (input.skills !== undefined) updates.skills = input.skills;
  if (input.availability !== undefined) updates.availability = input.availability;
  if (input.agreementSigned !== undefined) {
    updates.agreement_signed = input.agreementSigned;
  }
  if (input.confidentialitySigned !== undefined) {
    updates.confidentiality_signed = input.confidentialitySigned;
  }
  if (input.status !== undefined) updates.status = input.status;
  if (input.softDelete) updates.deleted_at = new Date().toISOString();

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No contractor updates supplied.", 400);
  }

  const { data, error } = await supabase
    .from("contractors")
    .update(updates)
    .eq("id", contractorId)
    .is("deleted_at", null)
    .select(
      "id, profile_id, primary_track, skills, availability, agreement_signed, confidentiality_signed, status, updated_at"
    )
    .maybeSingle();

  if (error) {
    throw new PortalActionError(`Failed updating contractor: ${error.message}`, 400);
  }
  if (!data) {
    throw new PortalActionError("Contractor not found.", 404);
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete ? "contractor_soft_deleted" : "contractor_updated",
    entityType: "contractor",
    entityId: contractorId,
    metadata: { updatedKeys: Object.keys(updates) },
    ipAddress,
  });

  return data;
}

export async function upsertContractorAdminRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  contractorId: string;
  input: ContractorAdminRecordInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, contractorId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Contractor compensation and mentoring notes are restricted to administrators.",
      403
    );
  }

  const { data, error } = await supabase
    .from("contractor_admin_records")
    .upsert(
      {
        contractor_id: contractorId,
        hourly_rate_minor: input.hourlyRateMinor,
        currency_code: input.currencyCode,
        internal_notes: input.internalNotes,
        mentoring_notes: input.mentoringNotes,
        performance_notes: input.performanceNotes,
        deleted_at: null,
      },
      { onConflict: "contractor_id" }
    )
    .select(
      "contractor_id, hourly_rate_minor, currency_code, internal_notes, mentoring_notes, performance_notes, updated_at"
    )
    .single();

  if (error || !data) {
    throw new PortalActionError(
      `Failed saving admin contractor record: ${error?.message ?? "Access denied"}`,
      error?.code === "42501" ? 403 : 400
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "contractor_admin_record_updated",
    entityType: "contractor_admin_record",
    entityId: contractorId,
    metadata: {
      hasRate: input.hourlyRateMinor !== null,
      currencyCode: input.currencyCode,
    },
    ipAddress,
  });

  return data;
}

export async function offboardContractorRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  contractorId: string;
  input: ContractorOffboardInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, contractorId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError("Only administrators can offboard contractors.", 403);
  }

  const { data: contractor, error: fetchErr } = await supabase
    .from("contractors")
    .select("id, profile_id, status")
    .eq("id", contractorId)
    .is("deleted_at", null)
    .maybeSingle();

  if (fetchErr) {
    throw new PortalActionError(`Failed reading contractor: ${fetchErr.message}`, 400);
  }
  if (!contractor) {
    throw new PortalActionError("Contractor not found.", 404);
  }

  const nowIso = new Date().toISOString();
  const profileId = contractor.profile_id as string;

  // Immediate DB-level & Auth-level revocation (Brief §7.4, §9)
  const [{ error: profileErr }, { error: ctrErr }, { error: assignErr }] =
    await Promise.all([
      supabase
        .from("profiles")
        .update({ is_active: false, offboarded_at: nowIso })
        .eq("id", profileId),
      supabase
        .from("contractors")
        .update({ status: "offboarded" })
        .eq("id", contractorId),
      supabase
        .from("assignments")
        .update({ is_active: false })
        .eq("profile_id", profileId)
        .eq("is_active", true),
    ]);

  if (profileErr || ctrErr || assignErr) {
    throw new PortalActionError(
      `Failed revoking contractor access: ${
        profileErr?.message ?? ctrErr?.message ?? assignErr?.message
      }`,
      400
    );
  }

  const serviceClient = getSupabaseServiceClient();
  const { error: banErr } = await serviceClient.auth.admin.updateUserById(profileId, {
    ban_duration: "876000h",
  });
  if (banErr) {
    throw new PortalActionError(
      `Database access revoked, but Supabase Auth revocation failed: ${banErr.message}`,
      500
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "contractor_offboarded",
    entityType: "contractor",
    entityId: contractorId,
    metadata: {
      profileId,
      reason: input.reason?.trim() || null,
      offboardedAt: nowIso,
    },
    ipAddress,
  });

  return { contractorId, profileId, offboardedAt: nowIso };
}

export async function updateOwnPortalProfile(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: PortalProfileUpdateInput | ContractorSelfProfileInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, ipAddress } = params;

  const { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .update({
      full_name: input.fullName,
      timezone: input.timezone,
    })
    .eq("id", actor.id)
    .is("deleted_at", null)
    .select("id, full_name, timezone, role")
    .single();

  if (profileErr || !profile) {
    throw new PortalActionError(
      `Failed updating profile: ${profileErr?.message ?? "Access denied"}`,
      400
    );
  }

  if (actor.role === "contractor" && "skills" in input && "availability" in input) {
    const serviceClient = getSupabaseServiceClient();
    const { error: ctrErr } = await serviceClient
      .from("contractors")
      .update({
        skills: input.skills,
        availability: input.availability,
      })
      .eq("profile_id", actor.id)
      .is("deleted_at", null);

    if (ctrErr) {
      throw new PortalActionError(
        `Profile saved, but failed updating availability/skills: ${ctrErr.message}`,
        400
      );
    }
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "portal_profile_updated",
    entityType: "profile",
    entityId: actor.id,
    metadata: {
      timezone: input.timezone,
      updatedContractorFields: actor.role === "contractor" && "skills" in input,
    },
    ipAddress,
  });

  return profile;
}

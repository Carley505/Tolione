import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditEntry } from "@/lib/portal/audit";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";
import type { PrivacyErasureInput } from "@/lib/validations/portal-phase6";

export interface PrivacySubjectSummaryRow {
  id: string;
  targetType: "lead" | "contractor_application";
  displayName: string;
  email: string;
  status: string;
  createdAt: string;
}

export async function exportSubjectPrivacyBundle(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  email?: string;
  organisationId?: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, email, organisationId, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Privacy data subject exports are strictly restricted to administrators.",
      403
    );
  }

  const trimmedEmail = email?.trim().toLowerCase() || "";
  if (!trimmedEmail && !organisationId) {
    throw new PortalActionError(
      "Provide a data subject email address or client organisation ID to export.",
      400
    );
  }

  const bundle: Record<string, unknown> = {
    exportedAtUtc: new Date().toISOString(),
    query: {
      email: trimmedEmail || null,
      organisationId: organisationId || null,
    },
    legalFrameworkNotice:
      "Prepared to support access and portability obligations under Kenya's Data Protection Act (2019), Canadian PIPEDA, and applicable US privacy laws (subject to legal counsel sign-off).",
  };

  if (organisationId) {
    const [
      { data: org },
      { data: contacts },
      { data: engagements },
      { data: grants },
      { data: invoices },
      { data: docs },
    ] = await Promise.all([
      supabase
        .from("organisations")
        .select("id, name, country, timezone, fiscal_year_end, services, status, created_at")
        .eq("id", organisationId)
        .maybeSingle(),
      supabase
        .from("contacts")
        .select("id, full_name, email, phone, title, is_primary, created_at")
        .eq("organisation_id", organisationId)
        .is("deleted_at", null),
      supabase
        .from("engagements")
        .select("id, title, service_pillar, engagement_model, status, created_at")
        .eq("organisation_id", organisationId)
        .is("deleted_at", null),
      supabase
        .from("grants")
        .select("id, funder_name, opportunity_title, stage, currency_code, amount_minor, deadline_at")
        .eq("organisation_id", organisationId)
        .is("deleted_at", null),
      supabase
        .from("invoices")
        .select("id, invoice_number, currency_code, total_minor, status, issued_at, paid_at")
        .eq("organisation_id", organisationId)
        .is("deleted_at", null),
      supabase
        .from("documents")
        .select("id, folder_path, title, mime_type, byte_size, version, checksum_sha256, visibility, created_at")
        .eq("organisation_id", organisationId)
        .is("deleted_at", null),
    ]);

    bundle.organisation = org ?? null;
    bundle.contacts = contacts ?? [];
    bundle.engagements = engagements ?? [];
    bundle.grants = grants ?? [];
    bundle.invoices = invoices ?? [];
    bundle.documentsMetadata = docs ?? [];
  }

  if (trimmedEmail) {
    const [{ data: profiles }, { data: contacts }, { data: leads }, { data: apps }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id, email, full_name, role, timezone, is_active, created_at")
          .ilike("email", trimmedEmail),
        supabase
          .from("contacts")
          .select("id, organisation_id, full_name, email, phone, title, created_at")
          .ilike("email", trimmedEmail),
        supabase
          .from("leads")
          .select("id, organisation_name, contact_name, email, phone, country, stage, created_at, anonymized_at")
          .ilike("email", trimmedEmail),
        supabase
          .from("contractor_applications")
          .select("id, full_name, email, phone, country, primary_track, status, created_at, anonymized_at")
          .ilike("email", trimmedEmail),
      ]);

    bundle.matchingProfiles = profiles ?? [];
    bundle.matchingContacts = contacts ?? [];
    bundle.matchingLeads = leads ?? [];
    bundle.matchingContractorApplications = apps ?? [];
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "subject_data_exported",
    entityType: organisationId ? "organisation" : "privacy_subject",
    entityId: organisationId ?? null,
    metadata: {
      hasEmailFilter: Boolean(trimmedEmail),
      organisationId: organisationId ?? null,
    },
    ipAddress,
  });

  return bundle;
}

export async function erasePublicSubmissionPii(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: PrivacyErasureInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Data subject erasure actions are strictly restricted to administrators.",
      403
    );
  }

  const nowIso = new Date().toISOString();
  const shortToken = input.targetId.slice(0, 8);
  const redactedEmail = `erased-${shortToken}@redacted.invalid`;

  if (input.targetType === "lead") {
    const { data: existing } = await supabase
      .from("leads")
      .select("id, converted_organisation_id, anonymized_at")
      .eq("id", input.targetId)
      .maybeSingle();

    if (!existing) {
      throw new PortalActionError("Lead enquiry record not found.", 404);
    }
    if (existing.anonymized_at) {
      throw new PortalActionError("Lead PII has already been erased.", 409);
    }

    const { error } = await supabase
      .from("leads")
      .update({
        contact_name: "[ERASED]",
        email: redactedEmail,
        phone: null,
        message: "[ERASED PURSUANT TO PRIVACY REQUEST]",
        anonymized_at: nowIso,
        deleted_at: nowIso,
      })
      .eq("id", input.targetId);

    if (error) {
      throw new PortalActionError(`Failed erasing lead PII: ${error.message}`, 400);
    }
  } else {
    const { data: existing } = await supabase
      .from("contractor_applications")
      .select("id, anonymized_at")
      .eq("id", input.targetId)
      .maybeSingle();

    if (!existing) {
      throw new PortalActionError("Contractor application record not found.", 404);
    }
    if (existing.anonymized_at) {
      throw new PortalActionError("Application PII has already been erased.", 409);
    }

    const { error } = await supabase
      .from("contractor_applications")
      .update({
        full_name: "[ERASED]",
        email: redactedEmail,
        phone: null,
        portfolio_url: null,
        cover_note: "[ERASED PURSUANT TO PRIVACY REQUEST]",
        anonymized_at: nowIso,
        deleted_at: nowIso,
      })
      .eq("id", input.targetId);

    if (error) {
      throw new PortalActionError(
        `Failed erasing application PII: ${error.message}`,
        400
      );
    }
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "subject_data_erased",
    entityType: input.targetType,
    entityId: input.targetId,
    metadata: {
      reason: input.reason,
      redactedEmail,
    },
    ipAddress,
  });

  return { id: input.targetId, anonymizedAt: nowIso };
}

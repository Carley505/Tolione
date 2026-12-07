import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditEntry } from "@/lib/portal/audit";
import { emitPortalNotification } from "@/lib/portal/notifications";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";
import {
  DEFAULT_GRANT_ELIGIBILITY_ITEMS,
  type CreateGrantEvidenceInput,
  type CreateGrantInput,
  type UpdateGrantEvidenceInput,
  type UpdateGrantInput,
} from "@/lib/validations/portal-phase5";

function parseOptionalIso(raw: string | null | undefined, label: string): string | null {
  if (!raw || !raw.trim()) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new PortalActionError(`Enter a valid ${label}.`, 400);
  }
  return parsed.toISOString();
}

export async function createGrantRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreateGrantInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, origin, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError(
      "Only administrators or assigned staff can create grant opportunities.",
      403
    );
  }

  const deadlineIso = parseOptionalIso(input.deadlineAt, "grant deadline");
  const reportIso = parseOptionalIso(input.nextReportAt, "reporting date");
  const nowIso = new Date().toISOString();

  const { data: grant, error } = await supabase
    .from("grants")
    .insert({
      organisation_id: input.organisationId,
      funder_name: input.funderName,
      opportunity_title: input.opportunityTitle,
      amount_minor: input.amountMinor ?? null,
      currency_code: input.currencyCode,
      deadline_at: deadlineIso,
      next_report_at: reportIso,
      stage: input.stage,
      lead_writer_id: input.leadWriterId ?? null,
      program_notes: input.programNotes,
      submission_reference: input.submissionReference,
      submitted_at: input.stage === "submitted" ? nowIso : null,
      decision_at:
        input.stage === "awarded" || input.stage === "declined" ? nowIso : null,
      eligibility_checklist:
        input.eligibilityChecklist ?? DEFAULT_GRANT_ELIGIBILITY_ITEMS,
      risk_flags: input.riskFlags ?? [],
    })
    .select(
      "id, organisation_id, funder_name, opportunity_title, amount_minor, currency_code, deadline_at, next_report_at, stage, lead_writer_id, program_notes, submission_reference, submitted_at, decision_at, eligibility_checklist, risk_flags, created_at"
    )
    .single();

  if (error || !grant) {
    throw new PortalActionError(
      `Failed creating grant record: ${error?.message ?? "Access denied"}`,
      error?.code === "42501" ? 403 : 400
    );
  }

  if (input.leadWriterId && input.leadWriterId !== actor.id) {
    await emitPortalNotification({
      recipientId: input.leadWriterId,
      type: "grant_assigned",
      title: "You have been assigned as lead writer on a grant opportunity.",
      targetPath: `/portal/grants?grant=${grant.id}`,
      origin,
      sendEmail: true,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "grant_created",
    entityType: "grant",
    entityId: grant.id,
    metadata: {
      organisationId: input.organisationId,
      stage: grant.stage,
      currencyCode: grant.currency_code,
    },
    ipAddress,
  });

  return grant;
}

export async function updateGrantRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  grantId: string;
  input: UpdateGrantInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, grantId, input, origin, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError(
      "Only administrators or assigned staff can update grant records.",
      403
    );
  }

  const { data: existing } = await supabase
    .from("grants")
    .select("id, organisation_id, stage, lead_writer_id, submitted_at, decision_at")
    .eq("id", grantId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    throw new PortalActionError("Grant opportunity not found or access denied.", 404);
  }

  const updates: Record<string, unknown> = {};
  const nowIso = new Date().toISOString();

  if (input.funderName !== undefined) updates.funder_name = input.funderName;
  if (input.opportunityTitle !== undefined)
    updates.opportunity_title = input.opportunityTitle;
  if (input.amountMinor !== undefined) updates.amount_minor = input.amountMinor;
  if (input.currencyCode !== undefined) updates.currency_code = input.currencyCode;
  if (input.deadlineAt !== undefined)
    updates.deadline_at = parseOptionalIso(input.deadlineAt, "grant deadline");
  if (input.nextReportAt !== undefined)
    updates.next_report_at = parseOptionalIso(input.nextReportAt, "reporting date");
  if (input.leadWriterId !== undefined) updates.lead_writer_id = input.leadWriterId;
  if (input.programNotes !== undefined) updates.program_notes = input.programNotes;
  if (input.submissionReference !== undefined)
    updates.submission_reference = input.submissionReference;
  if (input.eligibilityChecklist !== undefined)
    updates.eligibility_checklist = input.eligibilityChecklist;
  if (input.riskFlags !== undefined) updates.risk_flags = input.riskFlags;
  if (input.stage !== undefined) {
    updates.stage = input.stage;
    if (input.stage === "submitted" && !existing.submitted_at) {
      updates.submitted_at = nowIso;
    }
    if (
      (input.stage === "awarded" || input.stage === "declined") &&
      !existing.decision_at
    ) {
      updates.decision_at = nowIso;
    }
  }
  if (input.softDelete) updates.deleted_at = nowIso;

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No grant updates supplied.", 400);
  }

  const { data: updated, error } = await supabase
    .from("grants")
    .update(updates)
    .eq("id", grantId)
    .is("deleted_at", null)
    .select(
      "id, organisation_id, funder_name, opportunity_title, amount_minor, currency_code, deadline_at, next_report_at, stage, lead_writer_id, program_notes, submission_reference, submitted_at, decision_at, eligibility_checklist, risk_flags, updated_at"
    )
    .maybeSingle();

  if (error) {
    throw new PortalActionError(
      `Failed updating grant: ${error.message}`,
      error.code === "42501" ? 403 : 400
    );
  }
  if (!updated) {
    throw new PortalActionError("Grant opportunity not found or access denied.", 404);
  }

  if (
    input.leadWriterId &&
    input.leadWriterId !== existing.lead_writer_id &&
    input.leadWriterId !== actor.id
  ) {
    await emitPortalNotification({
      recipientId: input.leadWriterId,
      type: "grant_assigned",
      title: "You have been assigned as lead writer on a grant opportunity.",
      targetPath: `/portal/grants?grant=${grantId}`,
      origin,
      sendEmail: false,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete
      ? "grant_deleted"
      : input.stage && input.stage !== existing.stage
        ? "grant_stage_updated"
        : "grant_updated",
    entityType: "grant",
    entityId: grantId,
    metadata: {
      updatedKeys: Object.keys(updates),
      previousStage: existing.stage,
      nextStage: updated.stage,
    },
    ipAddress,
  });

  return updated;
}

async function assertGrantDocMatchesOrg(
  supabase: SupabaseClient,
  organisationId: string,
  documentId: string | null | undefined
): Promise<void> {
  if (!documentId) return;
  const { data: doc } = await supabase
    .from("documents")
    .select("id, organisation_id")
    .eq("id", documentId)
    .eq("organisation_id", organisationId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!doc) {
    throw new PortalActionError(
      "Linked document not found in this client organisation or inaccessible under your role.",
      400
    );
  }
}

export async function createGrantEvidenceRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  grantId: string;
  input: CreateGrantEvidenceInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, grantId, input, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError(
      "Only administrators or assigned staff can add supporting grant evidence.",
      403
    );
  }

  const { data: grant } = await supabase
    .from("grants")
    .select("id, organisation_id")
    .eq("id", grantId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!grant) {
    throw new PortalActionError("Grant opportunity not found or access denied.", 404);
  }

  await assertGrantDocMatchesOrg(
    supabase,
    String(grant.organisation_id),
    input.documentId
  );

  const { data: evidence, error } = await supabase
    .from("grant_evidence")
    .insert({
      grant_id: grantId,
      organisation_id: grant.organisation_id,
      claim_text: input.claimText,
      source_reference: input.sourceReference,
      document_id: input.documentId ?? null,
    })
    .select(
      "id, grant_id, organisation_id, claim_text, source_reference, document_id, created_at"
    )
    .single();

  if (error || !evidence) {
    throw new PortalActionError(
      `Failed adding grant evidence: ${error?.message ?? "Access denied"}`,
      error?.code === "42501" ? 403 : 400
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "grant_evidence_created",
    entityType: "grant_evidence",
    entityId: evidence.id,
    metadata: {
      grantId,
      hasDocumentLink: Boolean(evidence.document_id),
    },
    ipAddress,
  });

  return evidence;
}

export async function updateGrantEvidenceRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  evidenceId: string;
  input: UpdateGrantEvidenceInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, evidenceId, input, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError(
      "Only administrators or assigned staff can update grant evidence.",
      403
    );
  }

  const { data: existing } = await supabase
    .from("grant_evidence")
    .select("id, organisation_id, grant_id")
    .eq("id", evidenceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    throw new PortalActionError("Grant evidence item not found or access denied.", 404);
  }

  if (input.documentId !== undefined) {
    await assertGrantDocMatchesOrg(
      supabase,
      String(existing.organisation_id),
      input.documentId
    );
  }

  const updates: Record<string, unknown> = {};
  if (input.claimText !== undefined) updates.claim_text = input.claimText;
  if (input.sourceReference !== undefined)
    updates.source_reference = input.sourceReference;
  if (input.documentId !== undefined) updates.document_id = input.documentId;
  if (input.softDelete) updates.deleted_at = new Date().toISOString();

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No evidence updates supplied.", 400);
  }

  const { data: updated, error } = await supabase
    .from("grant_evidence")
    .update(updates)
    .eq("id", evidenceId)
    .is("deleted_at", null)
    .select(
      "id, grant_id, organisation_id, claim_text, source_reference, document_id, updated_at, deleted_at"
    )
    .maybeSingle();

  if (error) {
    throw new PortalActionError(
      `Failed updating grant evidence: ${error.message}`,
      error.code === "42501" ? 403 : 400
    );
  }
  if (!updated) {
    throw new PortalActionError("Grant evidence item not found or access denied.", 404);
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete
      ? "grant_evidence_deleted"
      : "grant_evidence_updated",
    entityType: "grant_evidence",
    entityId: evidenceId,
    metadata: { grantId: existing.grant_id, updatedKeys: Object.keys(updates) },
    ipAddress,
  });

  return updated;
}

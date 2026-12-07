import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditEntry } from "@/lib/portal/audit";
import {
  emitPortalNotification,
  loadAuthorizedOrgParticipants,
} from "@/lib/portal/notifications";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";
import { sanitizeCsvCell } from "@/lib/portal/phase4-governance";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import {
  formatMinutesAsHours,
  type CreateTimeEntryInput,
  type UpdateTimeEntryInput,
} from "@/lib/validations/portal-phase5";

async function notifyAssignedReviewersOnSubmission(params: {
  organisationId: string;
  actorId: string;
  timeEntryId: string;
  origin: string;
}) {
  try {
    const serviceClient = getSupabaseServiceClient();
    const [{ data: staffAssignments }, { data: admins }] = await Promise.all([
      serviceClient
        .from("assignments")
        .select("profile_id")
        .eq("organisation_id", params.organisationId)
        .eq("assignment_role", "staff")
        .eq("is_active", true)
        .is("deleted_at", null),
      serviceClient
        .from("profiles")
        .select("id")
        .eq("role", "admin")
        .eq("is_active", true)
        .is("offboarded_at", null)
        .is("deleted_at", null),
    ]);

    const recipients = new Set<string>();
    for (const a of staffAssignments ?? []) recipients.add(String(a.profile_id));
    for (const ad of admins ?? []) recipients.add(String(ad.id));
    recipients.delete(params.actorId);

    for (const recipientId of recipients) {
      await emitPortalNotification({
        recipientId,
        type: "time_entry_submitted",
        title: "Contractor timesheet submitted for review.",
        targetPath: `/portal/time?entry=${params.timeEntryId}`,
        origin: params.origin,
        sendEmail: false,
      });
    }
  } catch (err) {
    console.error(
      "Timesheet reviewer notification skipped:",
      err instanceof Error ? err.message : "Unknown error"
    );
  }
}

export async function createTimeEntryRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreateTimeEntryInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, origin, ipAddress } = params;
  if (actor.role !== "contractor" && actor.role !== "admin") {
    throw new PortalActionError(
      "Only contractors or administrators can log time entries.",
      403
    );
  }

  if (
    actor.role === "contractor" &&
    input.contractorProfileId &&
    input.contractorProfileId !== actor.id
  ) {
    throw new PortalActionError(
      "Contractors may only log time for their own profile.",
      403
    );
  }

  const contractorProfileId =
    actor.role === "admin"
      ? (input.contractorProfileId ?? actor.id)
      : actor.id;

  if (input.taskId) {
    const { data: taskRow } = await supabase
      .from("tasks")
      .select("id, organisation_id")
      .eq("id", input.taskId)
      .eq("organisation_id", input.organisationId)
      .is("deleted_at", null)
      .maybeSingle();

    if (!taskRow) {
      throw new PortalActionError(
        "Selected task does not exist in this client organisation or is inaccessible.",
        400
      );
    }
  }

  const nowIso = new Date().toISOString();
  const { data: entry, error } = await supabase
    .from("time_entries")
    .insert({
      contractor_profile_id: contractorProfileId,
      organisation_id: input.organisationId,
      task_id: input.taskId ?? null,
      work_date: input.workDate,
      duration_minutes: input.durationMinutes,
      notes: input.notes,
      status: input.status,
      submitted_at: input.status === "submitted" ? nowIso : null,
    })
    .select(
      "id, contractor_profile_id, organisation_id, task_id, work_date, duration_minutes, notes, status, review_notes, submitted_at, reviewed_by, reviewed_at, payout_id, created_at"
    )
    .single();

  if (error || !entry) {
    throw new PortalActionError(
      `Failed saving time entry: ${error?.message ?? "Access denied"}`,
      error?.code === "42501" ? 403 : 400
    );
  }

  if (entry.status === "submitted") {
    await notifyAssignedReviewersOnSubmission({
      organisationId: input.organisationId,
      actorId: actor.id,
      timeEntryId: entry.id,
      origin,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action:
      entry.status === "submitted"
        ? "time_entry_submitted"
        : "time_entry_created",
    entityType: "time_entry",
    entityId: entry.id,
    metadata: {
      organisationId: input.organisationId,
      durationMinutes: entry.duration_minutes,
      status: entry.status,
    },
    ipAddress,
  });

  return entry;
}

export async function updateTimeEntryRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  timeEntryId: string;
  input: UpdateTimeEntryInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, timeEntryId, input, origin, ipAddress } = params;
  if (actor.role === "client") {
    throw new PortalActionError(
      "Client accounts do not have access to internal time entries.",
      403
    );
  }

  const { data: existing } = await supabase
    .from("time_entries")
    .select(
      "id, contractor_profile_id, organisation_id, task_id, status, payout_id"
    )
    .eq("id", timeEntryId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    throw new PortalActionError("Time entry not found or access denied.", 404);
  }

  if (existing.payout_id) {
    throw new PortalActionError(
      "This time entry is linked to a contractor payout and cannot be altered unless the payout is cancelled.",
      409
    );
  }

  const nowIso = new Date().toISOString();

  if (actor.role === "contractor") {
    if (existing.contractor_profile_id !== actor.id) {
      throw new PortalActionError("You may only update your own time entries.", 403);
    }

    if (input.softDelete) {
      if (existing.status !== "draft") {
        throw new PortalActionError(
          "Only unsubmitted draft time entries can be discarded.",
          403
        );
      }

      // Omit .select() after setting deleted_at because time_entries SELECT RLS requires deleted_at is null
      const { error: delError } = await supabase
        .from("time_entries")
        .update({ deleted_at: nowIso })
        .eq("id", timeEntryId)
        .eq("contractor_profile_id", actor.id)
        .eq("status", "draft");

      if (delError) {
        throw new PortalActionError(
          `Failed discarding draft time entry: ${delError.message}`,
          delError.code === "42501" ? 403 : 400
        );
      }

      await writeAuditEntry({
        actorId: actor.id,
        actorRole: actor.role,
        action: "time_entry_deleted",
        entityType: "time_entry",
        entityId: timeEntryId,
        metadata: { organisationId: existing.organisation_id },
        ipAddress,
      });

      return { id: timeEntryId, deleted_at: nowIso };
    }

    if (existing.status !== "draft" && existing.status !== "rejected") {
      throw new PortalActionError(
        "Submitted or approved time entries cannot be edited unless rejected by a reviewer.",
        403
      );
    }

    if (
      input.status === "approved" ||
      input.status === "rejected" ||
      input.reviewNotes !== undefined
    ) {
      throw new PortalActionError(
        "Contractors cannot approve or reject time entries.",
        403
      );
    }

    if (input.taskId) {
      const { data: taskRow } = await supabase
        .from("tasks")
        .select("id")
        .eq("id", input.taskId)
        .eq("organisation_id", existing.organisation_id)
        .is("deleted_at", null)
        .maybeSingle();

      if (!taskRow) {
        throw new PortalActionError(
          "Selected task does not match this client organisation.",
          400
        );
      }
    }

    const contractorUpdates: Record<string, unknown> = {};
    if (input.taskId !== undefined) contractorUpdates.task_id = input.taskId;
    if (input.workDate !== undefined) contractorUpdates.work_date = input.workDate;
    if (input.durationMinutes !== undefined)
      contractorUpdates.duration_minutes = input.durationMinutes;
    if (input.notes !== undefined) contractorUpdates.notes = input.notes;
    if (input.status !== undefined) {
      contractorUpdates.status = input.status;
      if (input.status === "submitted") {
        contractorUpdates.submitted_at = nowIso;
        contractorUpdates.reviewed_by = null;
        contractorUpdates.reviewed_at = null;
        contractorUpdates.review_notes = "";
      }
    }

    if (Object.keys(contractorUpdates).length === 0) {
      throw new PortalActionError("No time entry updates supplied.", 400);
    }

    const { data: updated, error } = await supabase
      .from("time_entries")
      .update(contractorUpdates)
      .eq("id", timeEntryId)
      .is("deleted_at", null)
      .select(
        "id, contractor_profile_id, organisation_id, task_id, work_date, duration_minutes, notes, status, review_notes, submitted_at, reviewed_by, reviewed_at, payout_id, updated_at"
      )
      .maybeSingle();

    if (error || !updated) {
      throw new PortalActionError(
        `Failed updating time entry: ${error?.message ?? "Access denied"}`,
        error?.code === "42501" ? 403 : 400
      );
    }

    if (updated.status === "submitted") {
      await notifyAssignedReviewersOnSubmission({
        organisationId: String(existing.organisation_id),
        actorId: actor.id,
        timeEntryId,
        origin,
      });
    }

    await writeAuditEntry({
      actorId: actor.id,
      actorRole: actor.role,
      action:
        updated.status === "submitted"
          ? "time_entry_submitted"
          : "time_entry_updated",
      entityType: "time_entry",
      entityId: timeEntryId,
      metadata: { updatedKeys: Object.keys(contractorUpdates) },
      ipAddress,
    });

    return updated;
  }

  // Staff / Admin review or Admin update/soft-delete
  if (actor.role === "staff") {
    if (input.softDelete) {
      throw new PortalActionError(
        "Only administrators can delete time entries.",
        403
      );
    }
    if (input.status !== "approved" && input.status !== "rejected") {
      throw new PortalActionError(
        "Staff reviewers can only approve or reject submitted time entries.",
        403
      );
    }
    if (existing.status !== "submitted") {
      throw new PortalActionError(
        "Only submitted time entries can be approved or rejected.",
        409
      );
    }
  }

  const updates: Record<string, unknown> = {};
  if (input.softDelete && actor.role === "admin") {
    updates.deleted_at = nowIso;
  }
  if (actor.role === "admin") {
    if (input.taskId !== undefined) updates.task_id = input.taskId;
    if (input.workDate !== undefined) updates.work_date = input.workDate;
    if (input.durationMinutes !== undefined)
      updates.duration_minutes = input.durationMinutes;
    if (input.notes !== undefined) updates.notes = input.notes;
  }
  if (input.status !== undefined) {
    updates.status = input.status;
    if (input.status === "approved" || input.status === "rejected") {
      updates.reviewed_by = actor.id;
      updates.reviewed_at = nowIso;
      if (input.reviewNotes !== undefined) {
        updates.review_notes = input.reviewNotes;
      }
    }
  } else if (input.reviewNotes !== undefined) {
    updates.review_notes = input.reviewNotes;
  }

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No time entry updates supplied.", 400);
  }

  const { data: updated, error } = await supabase
    .from("time_entries")
    .update(updates)
    .eq("id", timeEntryId)
    .is("deleted_at", null)
    .select(
      "id, contractor_profile_id, organisation_id, task_id, work_date, duration_minutes, notes, status, review_notes, submitted_at, reviewed_by, reviewed_at, payout_id, updated_at, deleted_at"
    )
    .maybeSingle();

  if (error || !updated) {
    throw new PortalActionError(
      `Failed updating time entry: ${error?.message ?? "Access denied"}`,
      error?.code === "42501" ? 403 : 400
    );
  }

  if (
    (input.status === "approved" || input.status === "rejected") &&
    String(existing.contractor_profile_id) !== actor.id
  ) {
    await emitPortalNotification({
      recipientId: String(existing.contractor_profile_id),
      type: input.status === "approved" ? "time_entry_approved" : "time_entry_rejected",
      title:
        input.status === "approved"
          ? "Your submitted time entry was approved."
          : "Your submitted time entry needs revision.",
      targetPath: `/portal/time?entry=${timeEntryId}`,
      origin,
      sendEmail: false,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete
      ? "time_entry_deleted"
      : input.status === "approved"
        ? "time_entry_approved"
        : input.status === "rejected"
          ? "time_entry_rejected"
          : "time_entry_updated",
    entityType: "time_entry",
    entityId: timeEntryId,
    metadata: {
      previousStatus: existing.status,
      nextStatus: updated.status,
      updatedKeys: Object.keys(updates),
    },
    ipAddress,
  });

  return updated;
}

export interface TimeExportFilters {
  organisationId?: string;
  contractorProfileId?: string;
  status?: string;
  from?: string;
  to?: string;
}

export async function exportTimeEntriesCsv(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  filters: TimeExportFilters;
  ipAddress: string | null;
}) {
  const { supabase, actor, filters, ipAddress } = params;
  if (actor.role === "client") {
    throw new PortalActionError(
      "Client accounts do not have permission to export time logs.",
      403
    );
  }

  let query = supabase
    .from("time_entries")
    .select(
      "id, contractor_profile_id, organisation_id, task_id, work_date, duration_minutes, notes, status, review_notes, reviewed_at, created_at"
    )
    .is("deleted_at", null)
    .order("work_date", { ascending: false })
    .limit(1000);

  if (filters.organisationId) query = query.eq("organisation_id", filters.organisationId);
  if (filters.contractorProfileId)
    query = query.eq("contractor_profile_id", filters.contractorProfileId);
  if (filters.status && filters.status !== "all")
    query = query.eq("status", filters.status);
  if (filters.from) query = query.gte("work_date", filters.from);
  if (filters.to) query = query.lte("work_date", filters.to);

  const { data: rows, error } = await query;
  if (error) {
    throw new PortalActionError(`Failed exporting time entries: ${error.message}`, 403);
  }

  const orgIds = Array.from(new Set((rows ?? []).map((r) => String(r.organisation_id))));
  const taskIds = Array.from(
    new Set((rows ?? []).map((r) => r.task_id).filter(Boolean).map(String))
  );

  const [{ data: orgRows }, { data: taskRows }, participants] = await Promise.all([
    orgIds.length > 0
      ? supabase.from("organisations").select("id, name").in("id", orgIds)
      : Promise.resolve({ data: [] }),
    taskIds.length > 0
      ? supabase.from("tasks").select("id, title").in("id", taskIds)
      : Promise.resolve({ data: [] }),
    loadAuthorizedOrgParticipants(supabase, orgIds),
  ]);

  const orgMap = new Map((orgRows ?? []).map((o) => [String(o.id), String(o.name)]));
  const taskMap = new Map((taskRows ?? []).map((t) => [String(t.id), String(t.title)]));

  const header = [
    "work_date",
    "organisation",
    "contractor",
    "task",
    "hours",
    "duration_minutes",
    "status",
    "notes",
    "review_notes",
  ];

  const lines = [
    header.map(sanitizeCsvCell).join(","),
    ...(rows ?? []).map((row) =>
      [
        row.work_date,
        orgMap.get(String(row.organisation_id)) ?? "Organisation",
        participants.byProfileId.get(String(row.contractor_profile_id))?.fullName ??
          (row.contractor_profile_id === actor.id ? "You" : "Contractor"),
        row.task_id ? (taskMap.get(String(row.task_id)) ?? "Task") : "General",
        formatMinutesAsHours(Number(row.duration_minutes ?? 0)),
        row.duration_minutes,
        row.status,
        row.notes,
        row.review_notes ?? "",
      ]
        .map(sanitizeCsvCell)
        .join(",")
    ),
  ];

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "time_entries_exported",
    entityType: "time_entry",
    entityId: null,
    metadata: {
      rowCount: rows?.length ?? 0,
      filters,
    },
    ipAddress,
  });

  return lines.join("\r\n");
}

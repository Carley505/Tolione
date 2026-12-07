import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditEntry } from "@/lib/portal/audit";
import { emitPortalNotification } from "@/lib/portal/notifications";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import {
  computeNextRecurrenceDueDate,
  normalizeTaskBlueprints,
  type CreateCommentInput,
  type CreateEngagementInput,
  type CreateTaskInput,
  type CreateTemplateInput,
  type TaskRecurrenceRule,
  type UpdateEngagementInput,
  type UpdateTaskInput,
  type UpdateTemplateInput,
} from "@/lib/validations/portal-phase4";

export async function createEngagementTemplate(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreateTemplateInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Only administrators can create engagement templates.",
      403
    );
  }

  const { data, error } = await supabase
    .from("engagement_templates")
    .insert({
      name: input.name,
      service_pillar: input.servicePillar,
      default_model: input.defaultModel,
      description: input.description,
      task_blueprints: input.taskBlueprints,
      is_system: false,
      created_by: actor.id,
    })
    .select(
      "id, name, service_pillar, default_model, description, task_blueprints, is_system, created_at"
    )
    .single();

  if (error || !data) {
    throw new PortalActionError(
      `Failed creating template: ${error?.message ?? "Access denied"}`,
      400
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "engagement_template_created",
    entityType: "engagement_template",
    entityId: data.id,
    metadata: { name: input.name, taskCount: input.taskBlueprints.length },
    ipAddress,
  });

  return data;
}

export async function updateEngagementTemplate(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  templateId: string;
  input: UpdateTemplateInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, templateId, input, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Only administrators can modify engagement templates.",
      403
    );
  }

  const updates: Record<string, unknown> = {};
  if (input.name !== undefined) updates.name = input.name;
  if (input.servicePillar !== undefined) updates.service_pillar = input.servicePillar;
  if (input.defaultModel !== undefined) updates.default_model = input.defaultModel;
  if (input.description !== undefined) updates.description = input.description;
  if (input.taskBlueprints !== undefined) updates.task_blueprints = input.taskBlueprints;
  if (input.softDelete) updates.deleted_at = new Date().toISOString();

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No template updates supplied.", 400);
  }

  const { data, error } = await supabase
    .from("engagement_templates")
    .update(updates)
    .eq("id", templateId)
    .is("deleted_at", null)
    .select("id, name, service_pillar, default_model, description, task_blueprints")
    .maybeSingle();

  if (error) {
    throw new PortalActionError(`Failed updating template: ${error.message}`, 400);
  }
  if (!data) {
    throw new PortalActionError(
      "Custom template not found or protected system template cannot be edited.",
      404
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete ? "engagement_template_deleted" : "engagement_template_updated",
    entityType: "engagement_template",
    entityId: templateId,
    metadata: { updatedKeys: Object.keys(updates) },
    ipAddress,
  });

  return data;
}

export async function createEngagementRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreateEngagementInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError(
      "Only administrators or assigned staff can create client engagements.",
      403
    );
  }

  let templateBlueprints: ReturnType<typeof normalizeTaskBlueprints> = [];
  if (input.templateId) {
    const { data: tpl, error: tplErr } = await supabase
      .from("engagement_templates")
      .select("id, task_blueprints")
      .eq("id", input.templateId)
      .is("deleted_at", null)
      .maybeSingle();

    if (tplErr) {
      throw new PortalActionError(`Failed reading template: ${tplErr.message}`, 400);
    }
    if (!tpl) {
      throw new PortalActionError("Selected template not found.", 404);
    }
    templateBlueprints = normalizeTaskBlueprints(tpl.task_blueprints);
  }

  const { data: engagement, error: engErr } = await supabase
    .from("engagements")
    .insert({
      organisation_id: input.organisationId,
      template_id: input.templateId ?? null,
      title: input.title,
      service_pillar: input.servicePillar,
      engagement_model: input.engagementModel,
      status: input.status,
      notes: input.notes,
    })
    .select(
      "id, organisation_id, template_id, title, service_pillar, engagement_model, status, notes, created_at"
    )
    .single();

  if (engErr || !engagement) {
    throw new PortalActionError(
      `Failed creating engagement: ${engErr?.message ?? "Access denied"}`,
      engErr?.code === "42501" ? 403 : 400
    );
  }

  const baseAnchor = input.startDate ? new Date(`${input.startDate}T16:00:00.000Z`) : new Date();
  const validAnchor = Number.isNaN(baseAnchor.getTime()) ? new Date() : baseAnchor;

  let spawnedTaskCount = 0;
  if (templateBlueprints.length > 0) {
    const taskRows = templateBlueprints.map((bp) => {
      const dueDate = new Date(
        validAnchor.getTime() + bp.offsetDays * 24 * 60 * 60 * 1000
      ).toISOString();
      return {
        organisation_id: input.organisationId,
        engagement_id: engagement.id,
        title: bp.title,
        description: bp.description,
        due_at: dueDate,
        recurrence_rule: bp.recurrenceRule,
        status: "todo",
        visibility: bp.visibility,
      };
    });

    const { data: createdTasks, error: tasksErr } = await supabase
      .from("tasks")
      .insert(taskRows)
      .select("id");

    if (tasksErr) {
      throw new PortalActionError(
        `Engagement created, but failed instantiating template tasks: ${tasksErr.message}`,
        400
      );
    }
    spawnedTaskCount = (createdTasks ?? []).length;
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "engagement_created",
    entityType: "engagement",
    entityId: engagement.id,
    metadata: {
      organisationId: input.organisationId,
      templateId: input.templateId ?? null,
      spawnedTaskCount,
    },
    ipAddress,
  });

  return { engagement, spawnedTaskCount };
}

export async function updateEngagementRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  engagementId: string;
  input: UpdateEngagementInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, engagementId, input, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError(
      "Only administrators or assigned staff can modify engagements.",
      403
    );
  }

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.servicePillar !== undefined) updates.service_pillar = input.servicePillar;
  if (input.engagementModel !== undefined) updates.engagement_model = input.engagementModel;
  if (input.status !== undefined) updates.status = input.status;
  if (input.notes !== undefined) updates.notes = input.notes;
  if (input.softDelete) updates.deleted_at = new Date().toISOString();

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No engagement updates supplied.", 400);
  }

  const { data, error } = await supabase
    .from("engagements")
    .update(updates)
    .eq("id", engagementId)
    .is("deleted_at", null)
    .select(
      "id, organisation_id, template_id, title, service_pillar, engagement_model, status, notes, updated_at"
    )
    .maybeSingle();

  if (error) {
    throw new PortalActionError(`Failed updating engagement: ${error.message}`, 400);
  }
  if (!data) {
    throw new PortalActionError("Engagement not found or access denied.", 404);
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete ? "engagement_deleted" : "engagement_updated",
    entityType: "engagement",
    entityId: engagementId,
    metadata: { updatedKeys: Object.keys(updates) },
    ipAddress,
  });

  return data;
}

export async function createTaskRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreateTaskInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, origin, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError("Only administrators or staff can create tasks.", 403);
  }

  let parsedDue: string | null = null;
  if (input.dueAt) {
    const d = new Date(input.dueAt);
    if (Number.isNaN(d.getTime())) {
      throw new PortalActionError("Enter a valid due date and time.", 400);
    }
    parsedDue = d.toISOString();
  }

  const { data: task, error } = await supabase
    .from("tasks")
    .insert({
      organisation_id: input.organisationId,
      engagement_id: input.engagementId ?? null,
      title: input.title,
      description: input.description,
      assignee_id: input.assigneeId ?? null,
      backup_assignee_id: input.backupAssigneeId ?? null,
      reviewer_id: input.reviewerId ?? null,
      due_at: parsedDue,
      recurrence_rule: input.recurrenceRule ?? null,
      status: input.status,
      visibility: input.visibility,
    })
    .select(
      "id, organisation_id, engagement_id, title, description, assignee_id, backup_assignee_id, reviewer_id, due_at, recurrence_rule, status, visibility, created_at"
    )
    .single();

  if (error || !task) {
    throw new PortalActionError(
      `Failed creating task: ${error?.message ?? "Access denied"}`,
      error?.code === "42501" ? 403 : 400
    );
  }

  const recipients = new Set<string>();
  for (const rId of [input.assigneeId, input.backupAssigneeId, input.reviewerId]) {
    if (rId && rId !== actor.id) recipients.add(rId);
  }

  for (const recipientId of recipients) {
    await emitPortalNotification({
      recipientId,
      type: "task_assigned",
      title: "A task has been assigned to you in the Tolione GS Portal.",
      targetPath: `/portal/tasks?task=${task.id}`,
      origin,
      sendEmail: true,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "task_created",
    entityType: "task",
    entityId: task.id,
    metadata: {
      organisationId: input.organisationId,
      recurrenceRule: input.recurrenceRule ?? null,
      visibility: input.visibility,
    },
    ipAddress,
  });

  return task;
}

export async function updateTaskRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  taskId: string;
  input: UpdateTaskInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, taskId, input, origin, ipAddress } = params;

  const { data: existing, error: fetchErr } = await supabase
    .from("tasks")
    .select(
      "id, organisation_id, engagement_id, title, description, assignee_id, backup_assignee_id, reviewer_id, due_at, recurrence_rule, status, visibility, parent_task_id, completed_at"
    )
    .eq("id", taskId)
    .is("deleted_at", null)
    .maybeSingle();

  if (fetchErr) {
    throw new PortalActionError(`Failed reading task: ${fetchErr.message}`, 400);
  }
  if (!existing) {
    throw new PortalActionError("Task not found or access denied.", 404);
  }

  const isAdminOrStaff = actor.role === "admin" || actor.role === "staff";
  const isContractor = actor.role === "contractor";

  if (!isAdminOrStaff && !isContractor) {
    throw new PortalActionError("You do not have permission to update tasks.", 403);
  }

  if (isContractor) {
    const isParticipant =
      existing.assignee_id === actor.id ||
      existing.backup_assignee_id === actor.id ||
      existing.reviewer_id === actor.id;
    if (!isParticipant) {
      throw new PortalActionError("You are not assigned to this task.", 403);
    }

    const forbiddenFieldAttempt =
      input.title !== undefined ||
      input.description !== undefined ||
      input.engagementId !== undefined ||
      input.assigneeId !== undefined ||
      input.backupAssigneeId !== undefined ||
      input.reviewerId !== undefined ||
      input.dueAt !== undefined ||
      input.recurrenceRule !== undefined ||
      input.visibility !== undefined ||
      input.softDelete === true;

    if (forbiddenFieldAttempt) {
      throw new PortalActionError(
        "Contractors can update task workflow status only.",
        403
      );
    }

    if (
      input.status === "done" &&
      existing.reviewer_id &&
      existing.reviewer_id !== actor.id
    ) {
      throw new PortalActionError(
        "Tasks with a designated reviewer must be moved to In Review for sign-off before completion.",
        403
      );
    }
  }

  const updates: Record<string, unknown> = {};
  if (input.engagementId !== undefined) updates.engagement_id = input.engagementId;
  if (input.title !== undefined) updates.title = input.title;
  if (input.description !== undefined) updates.description = input.description;
  if (input.assigneeId !== undefined) updates.assignee_id = input.assigneeId;
  if (input.backupAssigneeId !== undefined) {
    updates.backup_assignee_id = input.backupAssigneeId;
  }
  if (input.reviewerId !== undefined) updates.reviewer_id = input.reviewerId;
  if (input.dueAt !== undefined) {
    if (!input.dueAt) {
      updates.due_at = null;
    } else {
      const parsed = new Date(input.dueAt);
      if (Number.isNaN(parsed.getTime())) {
        throw new PortalActionError("Enter a valid due date.", 400);
      }
      updates.due_at = parsed.toISOString();
    }
  }
  if (input.recurrenceRule !== undefined) updates.recurrence_rule = input.recurrenceRule;
  if (input.visibility !== undefined) updates.visibility = input.visibility;

  const nowIso = new Date().toISOString();
  const transitionedToDone =
    input.status === "done" && existing.status !== "done";
  const transitionedToReview =
    input.status === "in_review" && existing.status !== "in_review";

  if (input.status !== undefined) {
    updates.status = input.status;
    updates.completed_at = input.status === "done" ? nowIso : null;
  }
  if (input.softDelete) {
    updates.deleted_at = nowIso;
  }

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No task updates supplied.", 400);
  }

  const { data: updated, error: updateErr } = await supabase
    .from("tasks")
    .update(updates)
    .eq("id", taskId)
    .is("deleted_at", null)
    .select(
      "id, organisation_id, engagement_id, title, description, assignee_id, backup_assignee_id, reviewer_id, due_at, recurrence_rule, status, visibility, completed_at, updated_at"
    )
    .single();

  if (updateErr || !updated) {
    throw new PortalActionError(
      `Failed updating task: ${updateErr?.message ?? "Access denied"}`,
      400
    );
  }

  let nextRecurringTask: Record<string, unknown> | null = null;
  const activeRecurrence = (updated.recurrence_rule ?? null) as TaskRecurrenceRule | null;

  if (transitionedToDone && activeRecurrence && !input.softDelete) {
    const nextDueIso = computeNextRecurrenceDueDate(
      updated.due_at ? String(updated.due_at) : null,
      activeRecurrence,
      nowIso
    );

    const serviceClient = getSupabaseServiceClient();
    const { data: spawned, error: spawnErr } = await serviceClient
      .from("tasks")
      .insert({
        organisation_id: updated.organisation_id,
        engagement_id: updated.engagement_id,
        title: updated.title,
        description: updated.description,
        assignee_id: updated.assignee_id,
        backup_assignee_id: updated.backup_assignee_id,
        reviewer_id: updated.reviewer_id,
        due_at: nextDueIso,
        recurrence_rule: activeRecurrence,
        status: "todo",
        visibility: updated.visibility,
        parent_task_id: updated.id,
      })
      .select("id, title, due_at, status, recurrence_rule")
      .single();

    if (!spawnErr && spawned) {
      nextRecurringTask = spawned;
      await writeAuditEntry({
        actorId: actor.id,
        actorRole: actor.role,
        action: "task_recurrence_spawned",
        entityType: "task",
        entityId: spawned.id,
        metadata: {
          parentTaskId: updated.id,
          recurrenceRule: activeRecurrence,
          nextDueAt: nextDueIso,
        },
        ipAddress,
      });

      if (updated.assignee_id && updated.assignee_id !== actor.id) {
        await emitPortalNotification({
          recipientId: String(updated.assignee_id),
          type: "task_recurring_created",
          title: "Next recurring task occurrence scheduled.",
          targetPath: `/portal/tasks?task=${spawned.id}`,
          origin,
          sendEmail: false,
        });
      }
    }
  }

  if (transitionedToReview && updated.reviewer_id && updated.reviewer_id !== actor.id) {
    await emitPortalNotification({
      recipientId: String(updated.reviewer_id),
      type: "task_review_requested",
      title: "A task is ready for your peer review.",
      targetPath: `/portal/tasks?task=${updated.id}`,
      origin,
      sendEmail: true,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete
      ? "task_deleted"
      : transitionedToDone
        ? "task_completed"
        : "task_updated",
    entityType: "task",
    entityId: taskId,
    metadata: { updatedKeys: Object.keys(updates) },
    ipAddress,
  });

  return { task: updated, nextRecurringTask };
}

export async function createCommentRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreateCommentInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, origin, ipAddress } = params;

  if (actor.role === "client" && input.visibility !== "client_shared") {
    throw new PortalActionError(
      "Client comments must use client-shared visibility.",
      403
    );
  }

  // Verify the parent entity belongs to input.organisationId and is readable under caller RLS
  const entityTable =
    input.entityType === "task"
      ? "tasks"
      : input.entityType === "engagement"
        ? "engagements"
        : input.entityType === "grant"
          ? "grants"
          : "document_requests";

  const { data: parentEntity } = await supabase
    .from(entityTable)
    .select("id, organisation_id")
    .eq("id", input.entityId)
    .eq("organisation_id", input.organisationId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!parentEntity) {
    throw new PortalActionError(
      "Target item not found or access denied for comments.",
      404
    );
  }

  const { data: comment, error } = await supabase
    .from("comments")
    .insert({
      organisation_id: input.organisationId,
      entity_type: input.entityType,
      entity_id: input.entityId,
      author_id: actor.id,
      body: input.body,
      visibility: actor.role === "client" ? "client_shared" : input.visibility,
    })
    .select("id, organisation_id, entity_type, entity_id, author_id, body, visibility, created_at")
    .single();

  if (error || !comment) {
    throw new PortalActionError(
      `Failed posting comment: ${error?.message ?? "Access denied"}`,
      error?.code === "42501" ? 403 : 400
    );
  }

  if (input.entityType === "task") {
    const serviceClient = getSupabaseServiceClient();
    const { data: taskParticipants } = await serviceClient
      .from("tasks")
      .select("assignee_id, backup_assignee_id, reviewer_id")
      .eq("id", input.entityId)
      .maybeSingle();

    const notifyIds = new Set<string>();
    for (const candidate of [
      taskParticipants?.assignee_id,
      taskParticipants?.backup_assignee_id,
      taskParticipants?.reviewer_id,
    ]) {
      if (candidate && candidate !== actor.id) notifyIds.add(String(candidate));
    }

    for (const recipientId of notifyIds) {
      await emitPortalNotification({
        recipientId,
        type: "comment_added",
        title: "New message posted on an assigned task.",
        targetPath: `/portal/tasks?task=${input.entityId}`,
        origin,
        sendEmail: false,
      });
    }
  } else if (input.entityType === "grant") {
    const serviceClient = getSupabaseServiceClient();
    const { data: grantRow } = await serviceClient
      .from("grants")
      .select("lead_writer_id")
      .eq("id", input.entityId)
      .maybeSingle();

    if (grantRow?.lead_writer_id && String(grantRow.lead_writer_id) !== actor.id) {
      await emitPortalNotification({
        recipientId: String(grantRow.lead_writer_id),
        type: "grant_comment_added",
        title: "New message posted on a grant application you lead.",
        targetPath: `/portal/grants?grant=${input.entityId}`,
        origin,
        sendEmail: false,
      });
    }
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "comment_posted",
    entityType: "comment",
    entityId: comment.id,
    metadata: {
      targetType: input.entityType,
      targetId: input.entityId,
      visibility: comment.visibility,
    },
    ipAddress,
  });

  return comment;
}

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PortalRole } from "@/lib/auth/session-rules";
import {
  loadAuthorizedOrgParticipants,
  type ParticipantLabel,
} from "@/lib/portal/notifications";
import {
  queryGovernanceAuditLog,
  type GovernanceAuditEntry,
} from "@/lib/portal/phase4-governance";
import type { ServicePillar } from "@/lib/validations/portal-phase3";
import {
  normalizeTaskBlueprints,
  type CommentEntityType,
  type CommentVisibility,
  type DocumentRequestStatus,
  type DocumentScanStatus,
  type DocumentVisibility,
  type EngagementModel,
  type EngagementStatus,
  type TaskBlueprintItem,
  type TaskRecurrenceRule,
  type TaskStatus,
  type TaskVisibility,
} from "@/lib/validations/portal-phase4";

export interface PortalNotificationRow {
  id: string;
  type: string;
  title: string;
  target_path: string;
  read_at: string | null;
  created_at: string;
}

export interface PortalTemplateRow {
  id: string;
  name: string;
  service_pillar: ServicePillar;
  default_model: EngagementModel;
  description: string;
  task_blueprints: TaskBlueprintItem[];
  is_system: boolean;
}

export interface PortalEngagementRow {
  id: string;
  organisation_id: string;
  organisation_name: string;
  template_id: string | null;
  title: string;
  service_pillar: ServicePillar;
  engagement_model: EngagementModel;
  status: EngagementStatus;
  notes: string;
  created_at: string;
  task_open_count: number;
  task_total_count: number;
}

export interface PortalTaskRow {
  id: string;
  organisation_id: string;
  organisation_name: string;
  engagement_id: string | null;
  engagement_title: string | null;
  title: string;
  description: string;
  assignee_id: string | null;
  assignee_name: string | null;
  backup_assignee_id: string | null;
  backup_assignee_name: string | null;
  reviewer_id: string | null;
  reviewer_name: string | null;
  due_at: string | null;
  recurrence_rule: TaskRecurrenceRule | null;
  status: TaskStatus;
  visibility: TaskVisibility;
  parent_task_id: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface PortalCommentRow {
  id: string;
  organisation_id: string;
  entity_type: CommentEntityType;
  entity_id: string;
  author_id: string;
  author_name: string;
  body: string;
  visibility: CommentVisibility;
  created_at: string;
}

export interface PortalDocumentRow {
  id: string;
  organisation_id: string;
  organisation_name: string;
  document_group_id: string;
  folder_path: string;
  title: string;
  mime_type: string;
  byte_size: number;
  version: number;
  version_notes: string;
  checksum_sha256: string | null;
  scan_status: DocumentScanStatus;
  visibility: DocumentVisibility;
  uploaded_by: string | null;
  uploaded_by_name: string | null;
  created_at: string;
}

export interface PortalDocumentRequestRow {
  id: string;
  organisation_id: string;
  organisation_name: string;
  title: string;
  instructions: string;
  requested_by: string | null;
  requested_by_name: string | null;
  due_at: string | null;
  status: DocumentRequestStatus;
  fulfilled_document_id: string | null;
  created_at: string;
}

export interface PortalGovernanceSummary {
  auditEntries: GovernanceAuditEntry[];
  metrics: {
    overdueTasksCount: number;
    quarantinedDocumentsCount: number;
    openDocRequestsCount: number;
    activeContractorsMissingAgreements: number;
    activeStaffCount: number;
    recentAuditCount: number;
  };
}

export async function getPortalNotificationsFeed(
  supabase: SupabaseClient,
  userId: string
): Promise<{ notifications: PortalNotificationRow[]; unreadCount: number }> {
  const { data } = await supabase
    .from("notifications")
    .select("id, type, title, target_path, read_at, created_at")
    .eq("recipient_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(20);

  const notifications: PortalNotificationRow[] = (data ?? []).map((n) => ({
    id: String(n.id),
    type: String(n.type),
    title: String(n.title),
    target_path: String(n.target_path),
    read_at: n.read_at ? String(n.read_at) : null,
    created_at: String(n.created_at),
  }));

  return {
    notifications,
    unreadCount: notifications.filter((n) => n.read_at === null).length,
  };
}

export async function getPortalPhase4OverviewExtras(supabase: SupabaseClient) {
  const nowIso = new Date().toISOString();
  const nextWeekIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const [{ data: engagements }, { data: tasks }, { data: requests }, { data: orgs }] =
    await Promise.all([
      supabase
        .from("engagements")
        .select("id, status")
        .is("deleted_at", null)
        .eq("status", "active"),
      supabase
        .from("tasks")
        .select("id, organisation_id, title, due_at, status, visibility")
        .is("deleted_at", null)
        .neq("status", "done")
        .not("due_at", "is", null)
        .lte("due_at", nextWeekIso)
        .order("due_at", { ascending: true }),
      supabase
        .from("document_requests")
        .select("id, organisation_id, title, due_at, status")
        .is("deleted_at", null)
        .in("status", ["open", "submitted"])
        .order("created_at", { ascending: false }),
      supabase.from("organisations").select("id, name").is("deleted_at", null),
    ]);

  const orgMap = new Map<string, string>();
  for (const o of orgs ?? []) orgMap.set(String(o.id), String(o.name));

  const taskRows = tasks ?? [];
  const overdueTasksCount = taskRows.filter(
    (t) => t.due_at && String(t.due_at) < nowIso
  ).length;

  return {
    activeEngagementsCount: (engagements ?? []).length,
    overdueTasksCount,
    upcomingDeadlines: taskRows.slice(0, 6).map((t) => ({
      id: String(t.id),
      organisation_name: orgMap.get(String(t.organisation_id)) ?? "Organisation",
      title: String(t.title),
      due_at: String(t.due_at),
      status: t.status as TaskStatus,
      isOverdue: String(t.due_at) < nowIso,
    })),
    openDocRequestsCount: (requests ?? []).length,
  };
}

export async function getPortalEngagementsWorkspace(
  supabase: SupabaseClient,
  role: PortalRole
) {
  const canSeeTemplates = role === "admin" || role === "staff";

  const [{ data: orgRows }, { data: engRows }, { data: taskRows }, tplRes] =
    await Promise.all([
      supabase
        .from("organisations")
        .select("id, name")
        .is("deleted_at", null)
        .order("name", { ascending: true }),
      supabase
        .from("engagements")
        .select(
          "id, organisation_id, template_id, title, service_pillar, engagement_model, status, notes, created_at"
        )
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("tasks")
        .select("id, engagement_id, status")
        .is("deleted_at", null)
        .not("engagement_id", "is", null),
      canSeeTemplates
        ? supabase
            .from("engagement_templates")
            .select(
              "id, name, service_pillar, default_model, description, task_blueprints, is_system"
            )
            .is("deleted_at", null)
            .order("is_system", { ascending: false })
            .order("name", { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);

  const orgMap = new Map<string, string>();
  const organisations = (orgRows ?? []).map((o) => {
    const id = String(o.id);
    const name = String(o.name);
    orgMap.set(id, name);
    return { id, name };
  });

  const taskTotals = new Map<string, { open: number; total: number }>();
  for (const t of taskRows ?? []) {
    if (!t.engagement_id) continue;
    const engId = String(t.engagement_id);
    const cur = taskTotals.get(engId) ?? { open: 0, total: 0 };
    cur.total += 1;
    if (t.status !== "done") cur.open += 1;
    taskTotals.set(engId, cur);
  }

  const engagements: PortalEngagementRow[] = (engRows ?? []).map((e) => {
    const counts = taskTotals.get(String(e.id)) ?? { open: 0, total: 0 };
    return {
      id: String(e.id),
      organisation_id: String(e.organisation_id),
      organisation_name: orgMap.get(String(e.organisation_id)) ?? "Organisation",
      template_id: e.template_id ? String(e.template_id) : null,
      title: String(e.title),
      service_pillar: e.service_pillar as ServicePillar,
      engagement_model: e.engagement_model as EngagementModel,
      status: e.status as EngagementStatus,
      notes: String(e.notes ?? ""),
      created_at: String(e.created_at),
      task_open_count: counts.open,
      task_total_count: counts.total,
    };
  });

  const templates: PortalTemplateRow[] = (tplRes.data ?? []).map((tpl) => ({
    id: String(tpl.id),
    name: String(tpl.name),
    service_pillar: tpl.service_pillar as ServicePillar,
    default_model: tpl.default_model as EngagementModel,
    description: String(tpl.description ?? ""),
    task_blueprints: normalizeTaskBlueprints(tpl.task_blueprints),
    is_system: Boolean(tpl.is_system),
  }));

  return { organisations, engagements, templates };
}

export async function getPortalTasksWorkspace(supabase: SupabaseClient) {
  const [{ data: orgRows }, { data: engRows }, { data: taskRows }, { data: commentRows }] =
    await Promise.all([
      supabase
        .from("organisations")
        .select("id, name")
        .is("deleted_at", null)
        .order("name", { ascending: true }),
      supabase
        .from("engagements")
        .select("id, organisation_id, title")
        .is("deleted_at", null)
        .order("title", { ascending: true }),
      supabase
        .from("tasks")
        .select(
          "id, organisation_id, engagement_id, title, description, assignee_id, backup_assignee_id, reviewer_id, due_at, recurrence_rule, status, visibility, parent_task_id, completed_at, created_at"
        )
        .is("deleted_at", null)
        .order("due_at", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("comments")
        .select(
          "id, organisation_id, entity_type, entity_id, author_id, body, visibility, created_at"
        )
        .eq("entity_type", "task")
        .is("deleted_at", null)
        .order("created_at", { ascending: true }),
    ]);

  const orgMap = new Map<string, string>();
  const organisations = (orgRows ?? []).map((o) => {
    const id = String(o.id);
    const name = String(o.name);
    orgMap.set(id, name);
    return { id, name };
  });

  const engMap = new Map<string, string>();
  const engagements = (engRows ?? []).map((e) => {
    const id = String(e.id);
    const title = String(e.title);
    engMap.set(id, title);
    return { id, organisation_id: String(e.organisation_id), title };
  });

  const orgIds = Array.from(
    new Set([
      ...organisations.map((o) => o.id),
      ...(taskRows ?? []).map((t) => String(t.organisation_id)),
    ])
  );
  const { byOrgId, byProfileId } = await loadAuthorizedOrgParticipants(supabase, orgIds);

  const participantsByOrg: Record<string, ParticipantLabel[]> = {};
  for (const [oId, labels] of byOrgId.entries()) {
    participantsByOrg[oId] = labels;
  }

  const tasks: PortalTaskRow[] = (taskRows ?? []).map((t) => {
    const aId = t.assignee_id ? String(t.assignee_id) : null;
    const bId = t.backup_assignee_id ? String(t.backup_assignee_id) : null;
    const rId = t.reviewer_id ? String(t.reviewer_id) : null;
    return {
      id: String(t.id),
      organisation_id: String(t.organisation_id),
      organisation_name: orgMap.get(String(t.organisation_id)) ?? "Organisation",
      engagement_id: t.engagement_id ? String(t.engagement_id) : null,
      engagement_title: t.engagement_id
        ? (engMap.get(String(t.engagement_id)) ?? null)
        : null,
      title: String(t.title),
      description: String(t.description ?? ""),
      assignee_id: aId,
      assignee_name: aId ? (byProfileId.get(aId)?.fullName ?? "Team Member") : null,
      backup_assignee_id: bId,
      backup_assignee_name: bId ? (byProfileId.get(bId)?.fullName ?? "Backup") : null,
      reviewer_id: rId,
      reviewer_name: rId ? (byProfileId.get(rId)?.fullName ?? "Reviewer") : null,
      due_at: t.due_at ? String(t.due_at) : null,
      recurrence_rule: t.recurrence_rule
        ? (t.recurrence_rule as TaskRecurrenceRule)
        : null,
      status: t.status as TaskStatus,
      visibility: t.visibility as TaskVisibility,
      parent_task_id: t.parent_task_id ? String(t.parent_task_id) : null,
      completed_at: t.completed_at ? String(t.completed_at) : null,
      created_at: String(t.created_at),
    };
  });

  const comments: PortalCommentRow[] = (commentRows ?? []).map((c) => ({
    id: String(c.id),
    organisation_id: String(c.organisation_id),
    entity_type: c.entity_type as CommentEntityType,
    entity_id: String(c.entity_id),
    author_id: String(c.author_id),
    author_name: byProfileId.get(String(c.author_id))?.fullName ?? "Portal User",
    body: String(c.body),
    visibility: c.visibility as CommentVisibility,
    created_at: String(c.created_at),
  }));

  return { organisations, engagements, tasks, comments, participantsByOrg };
}

export async function getPortalDocumentsWorkspace(supabase: SupabaseClient) {
  const [{ data: orgRows }, { data: docRows }, { data: reqRows }] = await Promise.all([
    supabase
      .from("organisations")
      .select("id, name")
      .is("deleted_at", null)
      .order("name", { ascending: true }),
    supabase
      .from("documents")
      .select(
        "id, organisation_id, document_group_id, folder_path, title, mime_type, byte_size, version, version_notes, checksum_sha256, scan_status, visibility, uploaded_by, created_at"
      )
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("document_requests")
      .select(
        "id, organisation_id, title, instructions, requested_by, due_at, status, fulfilled_document_id, created_at"
      )
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
  ]);

  const orgMap = new Map<string, string>();
  const organisations = (orgRows ?? []).map((o) => {
    const id = String(o.id);
    const name = String(o.name);
    orgMap.set(id, name);
    return { id, name };
  });

  const orgIds = Array.from(
    new Set([
      ...organisations.map((o) => o.id),
      ...(docRows ?? []).map((d) => String(d.organisation_id)),
      ...(reqRows ?? []).map((r) => String(r.organisation_id)),
    ])
  );
  const { byProfileId } = await loadAuthorizedOrgParticipants(supabase, orgIds);

  const documents: PortalDocumentRow[] = (docRows ?? []).map((d) => ({
    id: String(d.id),
    organisation_id: String(d.organisation_id),
    organisation_name: orgMap.get(String(d.organisation_id)) ?? "Organisation",
    document_group_id: String(d.document_group_id),
    folder_path: String(d.folder_path || "/"),
    title: String(d.title),
    mime_type: String(d.mime_type),
    byte_size: Number(d.byte_size ?? 0),
    version: Number(d.version ?? 1),
    version_notes: String(d.version_notes ?? ""),
    checksum_sha256: d.checksum_sha256 ? String(d.checksum_sha256) : null,
    scan_status: (d.scan_status as DocumentScanStatus) || "clean",
    visibility: d.visibility as DocumentVisibility,
    uploaded_by: d.uploaded_by ? String(d.uploaded_by) : null,
    uploaded_by_name: d.uploaded_by
      ? (byProfileId.get(String(d.uploaded_by))?.fullName ?? "Portal User")
      : null,
    created_at: String(d.created_at),
  }));

  const requests: PortalDocumentRequestRow[] = (reqRows ?? []).map((r) => ({
    id: String(r.id),
    organisation_id: String(r.organisation_id),
    organisation_name: orgMap.get(String(r.organisation_id)) ?? "Organisation",
    title: String(r.title),
    instructions: String(r.instructions ?? ""),
    requested_by: r.requested_by ? String(r.requested_by) : null,
    requested_by_name: r.requested_by
      ? (byProfileId.get(String(r.requested_by))?.fullName ?? "Tolione Team")
      : null,
    due_at: r.due_at ? String(r.due_at) : null,
    status: r.status as DocumentRequestStatus,
    fulfilled_document_id: r.fulfilled_document_id
      ? String(r.fulfilled_document_id)
      : null,
    created_at: String(r.created_at),
  }));

  return { organisations, documents, requests };
}

export async function getPortalGovernanceWorkspace(
  supabase: SupabaseClient,
  actor: { id: string; role: PortalRole },
  filters: { actionFilter?: string; entityTypeFilter?: string } = {}
): Promise<PortalGovernanceSummary> {
  const nowIso = new Date().toISOString();

  const [
    auditEntries,
    { count: overdueTasksCount },
    { count: quarantinedDocumentsCount },
    { count: openDocRequestsCount },
    { data: contractorRows },
    { count: activeStaffCount },
  ] = await Promise.all([
    queryGovernanceAuditLog(supabase, actor, { ...filters, limit: 150 }),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .is("deleted_at", null)
      .neq("status", "done")
      .not("due_at", "is", null)
      .lt("due_at", nowIso),
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .is("deleted_at", null)
      .eq("scan_status", "blocked"),
    supabase
      .from("document_requests")
      .select("id", { count: "exact", head: true })
      .is("deleted_at", null)
      .in("status", ["open", "submitted"]),
    supabase
      .from("contractors")
      .select("id, agreement_signed, confidentiality_signed, status")
      .is("deleted_at", null)
      .neq("status", "offboarded"),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "staff")
      .eq("is_active", true)
      .is("offboarded_at", null)
      .is("deleted_at", null),
  ]);

  const activeContractorsMissingAgreements = (contractorRows ?? []).filter(
    (c) => !c.agreement_signed || !c.confidentiality_signed
  ).length;

  return {
    auditEntries,
    metrics: {
      overdueTasksCount: overdueTasksCount ?? 0,
      quarantinedDocumentsCount: quarantinedDocumentsCount ?? 0,
      openDocRequestsCount: openDocRequestsCount ?? 0,
      activeContractorsMissingAgreements,
      activeStaffCount: activeStaffCount ?? 0,
      recentAuditCount: auditEntries.length,
    },
  };
}

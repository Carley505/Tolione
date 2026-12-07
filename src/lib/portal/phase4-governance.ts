import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditEntry } from "@/lib/portal/audit";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";

export interface GovernanceAuditEntry {
  id: string;
  actor_id: string | null;
  actor_role: string | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface AuditFilterOptions {
  actionFilter?: string;
  entityTypeFilter?: string;
  limit?: number;
}

export function sanitizeCsvCell(value: unknown): string {
  const raw =
    value === null || value === undefined
      ? ""
      : typeof value === "string"
        ? value
        : JSON.stringify(value);
  const formulaProtected = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = formulaProtected.replace(/"/g, '""');
  return `"${escaped}"`;
}

export async function queryGovernanceAuditLog(
  supabase: SupabaseClient,
  actor: PortalActor,
  filters: AuditFilterOptions = {}
): Promise<GovernanceAuditEntry[]> {
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Audit logs and governance controls are restricted to administrators.",
      403
    );
  }

  const limit = Math.min(Math.max(filters.limit ?? 100, 1), 500);
  let query = supabase
    .from("audit_log")
    .select("id, actor_id, actor_role, action, entity_type, entity_id, metadata, ip_address, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (filters.actionFilter?.trim()) {
    query = query.ilike("action", `%${filters.actionFilter.trim()}%`);
  }
  if (filters.entityTypeFilter?.trim()) {
    query = query.eq("entity_type", filters.entityTypeFilter.trim());
  }

  const [{ data: logs, error }, { data: profiles }] = await Promise.all([
    query,
    supabase.from("profiles").select("id, full_name"),
  ]);

  if (error) {
    throw new PortalActionError(`Failed reading audit log: ${error.message}`, 403);
  }

  const nameById = new Map<string, string>();
  for (const p of profiles ?? []) {
    nameById.set(String(p.id), String(p.full_name));
  }

  return (logs ?? []).map((row) => ({
    id: String(row.id),
    actor_id: row.actor_id ? String(row.actor_id) : null,
    actor_role: row.actor_role ? String(row.actor_role) : null,
    actor_name: row.actor_id ? (nameById.get(String(row.actor_id)) ?? null) : null,
    action: String(row.action),
    entity_type: String(row.entity_type),
    entity_id: row.entity_id ? String(row.entity_id) : null,
    metadata:
      row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {},
    ip_address: row.ip_address ? String(row.ip_address) : null,
    created_at: String(row.created_at),
  }));
}

export async function exportAuditLogCsv(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  filters: AuditFilterOptions;
  ipAddress: string | null;
}) {
  const rows = await queryGovernanceAuditLog(params.supabase, params.actor, {
    ...params.filters,
    limit: 500,
  });

  await writeAuditEntry({
    actorId: params.actor.id,
    actorRole: params.actor.role,
    action: "audit_log_exported",
    entityType: "audit_log",
    entityId: null,
    metadata: {
      rowCount: rows.length,
      actionFilter: params.filters.actionFilter ?? null,
      entityTypeFilter: params.filters.entityTypeFilter ?? null,
    },
    ipAddress: params.ipAddress,
  });

  const header = [
    "created_at_utc",
    "action",
    "entity_type",
    "entity_id",
    "actor_role",
    "actor_name",
    "actor_id",
    "ip_address",
    "metadata_json",
  ].join(",");

  const bodyLines = rows.map((row) =>
    [
      row.created_at,
      row.action,
      row.entity_type,
      row.entity_id ?? "",
      row.actor_role ?? "",
      row.actor_name ?? "",
      row.actor_id ?? "",
      row.ip_address ?? "",
      JSON.stringify(row.metadata),
    ]
      .map(sanitizeCsvCell)
      .join(",")
  );

  return [header, ...bodyLines].join("\r\n");
}

export async function markUserNotificationsRead(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  notificationId?: string;
  markAllRead?: boolean;
}) {
  const nowIso = new Date().toISOString();
  let query = params.supabase
    .from("notifications")
    .update({ read_at: nowIso })
    .eq("recipient_id", params.actor.id)
    .is("deleted_at", null)
    .is("read_at", null);

  if (params.notificationId && !params.markAllRead) {
    query = query.eq("id", params.notificationId);
  }

  const { error } = await query;
  if (error) {
    throw new PortalActionError(`Failed marking notifications read: ${error.message}`, 400);
  }

  return { ok: true };
}

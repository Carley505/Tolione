import { getSupabaseServiceClient } from "@/lib/supabase/server";

export interface AuditEventInput {
  actorId: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function writeAuditEntry(input: AuditEventInput): Promise<void> {
  try {
    const adminClient = getSupabaseServiceClient();
    const { error } = await adminClient.from("audit_log").insert({
      actor_id: input.actorId,
      actor_role: input.actorRole,
      action: input.action,
      entity_type: input.entityType,
      entity_id: input.entityId ?? null,
      metadata: input.metadata ?? {},
      ip_address: input.ipAddress ?? null,
    });
    if (error) {
      console.error("Failed to record audit log entry:", error.message);
    }
  } catch (err) {
    console.error(
      "Audit logging error:",
      err instanceof Error ? err.message : "Unknown error"
    );
  }
}

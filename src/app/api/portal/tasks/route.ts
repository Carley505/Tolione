import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createTaskRecord } from "@/lib/portal/phase4-engagements-tasks";
import { createTaskSchema } from "@/lib/validations/portal-phase4";

export async function GET() {
  const auth = await requireApiPortalSession();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.context.supabase
    .from("tasks")
    .select(
      "id, organisation_id, engagement_id, title, description, assignee_id, backup_assignee_id, reviewer_id, due_at, recurrence_rule, status, visibility, parent_task_id, completed_at, created_at"
    )
    .is("deleted_at", null)
    .order("due_at", { ascending: true, nullsFirst: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, tasks: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createTaskSchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const task = await createTaskRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, task }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

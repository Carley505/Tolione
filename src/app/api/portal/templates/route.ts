import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createEngagementTemplate } from "@/lib/portal/phase4-engagements-tasks";
import { createTemplateSchema } from "@/lib/validations/portal-phase4";

export async function GET() {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.context.supabase
    .from("engagement_templates")
    .select(
      "id, name, service_pillar, default_model, description, task_blueprints, is_system, created_at"
    )
    .is("deleted_at", null)
    .order("is_system", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, templates: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createTemplateSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const template = await createEngagementTemplate({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, template }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createEngagementRecord } from "@/lib/portal/phase4-engagements-tasks";
import { createEngagementSchema } from "@/lib/validations/portal-phase4";

export async function GET() {
  const auth = await requireApiPortalSession();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.context.supabase
    .from("engagements")
    .select(
      "id, organisation_id, template_id, title, service_pillar, engagement_model, status, notes, created_at"
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, engagements: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createEngagementSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const result = await createEngagementRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

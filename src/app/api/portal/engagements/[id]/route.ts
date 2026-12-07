import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updateEngagementRecord } from "@/lib/portal/phase4-engagements-tasks";
import { updateEngagementSchema } from "@/lib/validations/portal-phase4";

export async function PATCH(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid engagement ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updateEngagementSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const engagement = await updateEngagementRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      engagementId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, engagement });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

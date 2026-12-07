import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updateEngagementTemplate } from "@/lib/portal/phase4-engagements-tasks";
import { updateTemplateSchema } from "@/lib/validations/portal-phase4";

export async function PATCH(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid template ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updateTemplateSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const template = await updateEngagementTemplate({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      templateId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, template });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

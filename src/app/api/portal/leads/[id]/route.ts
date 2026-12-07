import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updateLeadRecord } from "@/lib/portal/phase3-leads";
import { leadUpdateSchema } from "@/lib/validations/portal-phase3";

export async function PATCH(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid lead ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, leadUpdateSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const updated = await updateLeadRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      leadId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, lead: updated });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

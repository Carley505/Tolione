import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updateDocumentRequestRecord } from "@/lib/portal/phase4-documents";
import { updateDocumentRequestSchema } from "@/lib/validations/portal-phase4";

export async function PATCH(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin", "staff", "client"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid request ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updateDocumentRequestSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const requestRow = await updateDocumentRequestRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      requestId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, request: requestRow });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

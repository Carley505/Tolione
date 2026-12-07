import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updateDocumentMetadata } from "@/lib/portal/phase4-documents";
import { updateDocumentSchema } from "@/lib/validations/portal-phase4";

export async function PATCH(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updateDocumentSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const document = await updateDocumentMetadata({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      documentId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, document });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

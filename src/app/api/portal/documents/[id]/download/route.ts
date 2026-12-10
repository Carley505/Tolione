import { NextResponse, type NextRequest } from "next/server";
import {
  enforcePortalRateLimit,
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { generateSignedDocumentDownloadUrl } from "@/lib/portal/phase4-documents";

export async function GET(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession();
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
  }

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const rateLimited = await enforcePortalRateLimit({
      prefix: "doc_download",
      actorId: auth.context.profile.id,
      ipAddress,
      maxRequests: 40,
    });
    if (rateLimited) return rateLimited;

    const result = await generateSignedDocumentDownloadUrl({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      documentId: id,
      ipAddress,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

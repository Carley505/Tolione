import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import {
  parseMultipartDocumentRequest,
  uploadDocumentToVault,
} from "@/lib/portal/phase4-documents";

export async function POST(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin", "staff", "client"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
  }

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const { meta, fileName, mimeType, fileBuffer } = await parseMultipartDocumentRequest({
      request,
      requireOrganisationId: false,
      defaultTitle: "",
    });

    const document = await uploadDocumentToVault({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      organisationId: meta.organisationId,
      folderPath: meta.folderPath,
      title: meta.title,
      visibility: meta.visibility,
      versionNotes: meta.versionNotes,
      existingDocumentId: id,
      fileName,
      mimeType,
      fileBuffer,
      origin,
      ipAddress,
    });

    return NextResponse.json({ ok: true, document }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import {
  parseMultipartDocumentRequest,
  uploadDocumentToVault,
} from "@/lib/portal/phase4-documents";

export async function GET() {
  const auth = await requireApiPortalSession();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.context.supabase
    .from("documents")
    .select(
      "id, organisation_id, document_group_id, folder_path, title, mime_type, byte_size, version, version_notes, checksum_sha256, scan_status, visibility, uploaded_by, created_at"
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, documents: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin", "staff", "client"]);
  if (!auth.ok) return auth.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const { meta, fileName, mimeType, fileBuffer } = await parseMultipartDocumentRequest({
      request,
      requireOrganisationId: true,
    });

    const document = await uploadDocumentToVault({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      organisationId: meta.organisationId,
      folderPath: meta.folderPath,
      title: meta.title,
      visibility: meta.visibility,
      versionNotes: meta.versionNotes,
      documentRequestId: meta.documentRequestId,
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

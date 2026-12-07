import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createDocumentRequestRecord } from "@/lib/portal/phase4-documents";
import { createDocumentRequestSchema } from "@/lib/validations/portal-phase4";

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createDocumentRequestSchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const requestRow = await createDocumentRequestRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, request: requestRow }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

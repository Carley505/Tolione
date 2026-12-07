import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createGrantEvidenceRecord } from "@/lib/portal/phase5-grants";
import { createGrantEvidenceSchema } from "@/lib/validations/portal-phase5";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid grant ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, createGrantEvidenceSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const evidence = await createGrantEvidenceRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      grantId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, evidence }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

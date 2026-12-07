import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updateContractorRecord } from "@/lib/portal/phase3-contractors";
import { updateContractorSchema } from "@/lib/validations/portal-phase3";

export async function PATCH(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid contractor ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updateContractorSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const contractor = await updateContractorRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      contractorId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, contractor });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updateClientOrganisation } from "@/lib/portal/phase3-clients";
import { updateOrganisationSchema } from "@/lib/validations/portal-phase3";

export async function PATCH(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid client ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updateOrganisationSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const organisation = await updateClientOrganisation({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      organisationId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, organisation });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

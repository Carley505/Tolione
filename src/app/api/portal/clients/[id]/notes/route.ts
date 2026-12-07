import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { upsertOrganisationAdminNotes } from "@/lib/portal/phase3-clients";
import { organisationNotesSchema } from "@/lib/validations/portal-phase3";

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

  const body = await parseJsonWithSchema(request, organisationNotesSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const notes = await upsertOrganisationAdminNotes({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      organisationId: id,
      internalNotes: body.data.internalNotes,
      ipAddress,
    });
    return NextResponse.json({ ok: true, notes });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

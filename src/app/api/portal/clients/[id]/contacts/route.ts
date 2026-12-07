import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import {
  createOrganisationContact,
  updateOrganisationContact,
} from "@/lib/portal/phase3-clients";
import {
  contactCreateSchema,
  contactUpdateSchema,
} from "@/lib/validations/portal-phase3";

export async function POST(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid client ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, contactCreateSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const contact = await createOrganisationContact({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      organisationId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, contact }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

export async function PATCH(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid client ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, contactUpdateSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const contact = await updateOrganisationContact({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      organisationId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, contact });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

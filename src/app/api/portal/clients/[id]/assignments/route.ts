import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import {
  assignProfileToOrganisation,
  removeOrganisationAssignment,
} from "@/lib/portal/phase3-clients";
import {
  assignmentCreateSchema,
  assignmentDeleteSchema,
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

  const body = await parseJsonWithSchema(request, assignmentCreateSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const assignment = await assignProfileToOrganisation({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      organisationId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, assignment }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

export async function DELETE(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await routeContext.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid client ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, assignmentDeleteSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const assignment = await removeOrganisationAssignment({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      organisationId: id,
      assignmentId: body.data.assignmentId,
      ipAddress,
    });
    return NextResponse.json({ ok: true, assignment });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

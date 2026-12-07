import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createClientOrganisation } from "@/lib/portal/phase3-clients";
import { createOrganisationSchema } from "@/lib/validations/portal-phase3";

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createOrganisationSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const organisation = await createClientOrganisation({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, organisation }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

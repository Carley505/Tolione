import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updateOwnPortalProfile } from "@/lib/portal/phase3-contractors";
import {
  contractorSelfProfileSchema,
  portalProfileUpdateSchema,
} from "@/lib/validations/portal-phase3";

export async function PATCH(request: NextRequest) {
  const auth = await requireApiPortalSession();
  if (!auth.ok) return auth.response;

  const isContractor = auth.context.profile.role === "contractor";
  const body = await parseJsonWithSchema(
    request,
    isContractor ? contractorSelfProfileSchema : portalProfileUpdateSchema
  );
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const updated = await updateOwnPortalProfile({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, profile: updated });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

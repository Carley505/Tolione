import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updatePortalUserAccess } from "@/lib/portal/phase6-settings";
import { updatePortalUserSchema } from "@/lib/validations/portal-phase6";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid user profile ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updatePortalUserSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const user = await updatePortalUserAccess({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      targetUserId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, user });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

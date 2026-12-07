import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updatePayoutRecord } from "@/lib/portal/phase5-billing";
import { updatePayoutSchema } from "@/lib/validations/portal-phase5";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid payout ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updatePayoutSchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const payout = await updatePayoutRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      payoutId: id,
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, payout });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

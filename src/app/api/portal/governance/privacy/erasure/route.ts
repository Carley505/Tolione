import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { erasePublicSubmissionPii } from "@/lib/portal/phase6-privacy";
import { privacyErasureSchema } from "@/lib/validations/portal-phase6";

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, privacyErasureSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const result = await erasePublicSubmissionPii({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

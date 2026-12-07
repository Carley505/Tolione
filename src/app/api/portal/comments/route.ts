import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createCommentRecord } from "@/lib/portal/phase4-engagements-tasks";
import { createCommentSchema } from "@/lib/validations/portal-phase4";

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession();
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createCommentSchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const comment = await createCommentRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, comment }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

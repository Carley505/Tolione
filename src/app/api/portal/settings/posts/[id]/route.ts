import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updatePostRecord } from "@/lib/portal/phase6-settings";
import { updatePostSchema } from "@/lib/validations/portal-phase6";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid post ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updatePostSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const post = await updatePostRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      postId: id,
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, post });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

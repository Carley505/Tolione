import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createPostRecord, listAdminPosts } from "@/lib/portal/phase6-settings";
import { createPostSchema } from "@/lib/validations/portal-phase6";

export async function GET() {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  try {
    const posts = await listAdminPosts(auth.context.supabase, {
      id: auth.context.profile.id,
      role: auth.context.profile.role,
    });
    return NextResponse.json({ ok: true, posts });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createPostSchema);
  if (!body.ok) return body.response;

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const post = await createPostRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      ipAddress,
    });
    return NextResponse.json({ ok: true, post }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

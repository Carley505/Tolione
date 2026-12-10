import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import {
  inviteAdminOrStaffUser,
  listPortalUsersDirectory,
} from "@/lib/portal/phase6-settings";
import { inviteTeamUserSchema } from "@/lib/validations/portal-phase6";

export async function GET() {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  try {
    const users = await listPortalUsersDirectory(auth.context.supabase, {
      id: auth.context.profile.id,
      role: auth.context.profile.role,
    });
    return NextResponse.json({ ok: true, users });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, inviteTeamUserSchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const invite = await inviteAdminOrStaffUser({
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, invite }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

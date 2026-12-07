import { NextResponse, type NextRequest } from "next/server";
import { mapPortalErrorResponse, requireApiPortalSession } from "@/lib/portal/api-helpers";
import { queryGovernanceAuditLog } from "@/lib/portal/phase4-governance";

export async function GET(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  try {
    const entries = await queryGovernanceAuditLog(
      auth.context.supabase,
      { id: auth.context.profile.id, role: auth.context.profile.role },
      {
        actionFilter: searchParams.get("action") ?? undefined,
        entityTypeFilter: searchParams.get("entityType") ?? undefined,
      }
    );
    return NextResponse.json({ ok: true, entries });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

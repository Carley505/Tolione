import { NextResponse, type NextRequest } from "next/server";
import {
  isValidUuid,
  mapPortalErrorResponse,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { generateReportsWorkspaceData } from "@/lib/portal/phase5-reports";

export async function GET(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const organisationId = sp.get("organisationId") ?? undefined;
  if (organisationId && !isValidUuid(organisationId)) {
    return NextResponse.json({ error: "Invalid organisation filter." }, { status: 400 });
  }

  try {
    const report = await generateReportsWorkspaceData(
      auth.context.supabase,
      { id: auth.context.profile.id, role: auth.context.profile.role },
      {
        organisationId,
        from: sp.get("from") ?? undefined,
        to: sp.get("to") ?? undefined,
      }
    );
    return NextResponse.json({ ok: true, report });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

import { NextResponse, type NextRequest } from "next/server";
import {
  enforcePortalRateLimit,
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { exportSubjectPrivacyBundle } from "@/lib/portal/phase6-privacy";

export async function GET(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const email = sp.get("email") ?? undefined;
  const organisationId = sp.get("organisationId") ?? undefined;

  if (organisationId && !isValidUuid(organisationId)) {
    return NextResponse.json({ error: "Invalid organisation ID." }, { status: 400 });
  }

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const rateLimited = await enforcePortalRateLimit({
      prefix: "privacy_export",
      actorId: auth.context.profile.id,
      ipAddress,
      maxRequests: 20,
    });
    if (rateLimited) return rateLimited;

    const bundle = await exportSubjectPrivacyBundle({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      email,
      organisationId,
      ipAddress,
    });

    const dateStamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(bundle, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="tolione-privacy-export-${dateStamp}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

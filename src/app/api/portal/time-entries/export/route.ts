import { NextResponse, type NextRequest } from "next/server";
import {
  enforcePortalRateLimit,
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { exportTimeEntriesCsv } from "@/lib/portal/phase5-time";

export async function GET(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin", "staff", "contractor"]);
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const organisationId = sp.get("organisationId") ?? undefined;
  const contractorProfileId = sp.get("contractorProfileId") ?? undefined;

  if (organisationId && !isValidUuid(organisationId)) {
    return NextResponse.json({ error: "Invalid organisation filter." }, { status: 400 });
  }
  if (contractorProfileId && !isValidUuid(contractorProfileId)) {
    return NextResponse.json({ error: "Invalid contractor filter." }, { status: 400 });
  }

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const rateLimited = await enforcePortalRateLimit({
      prefix: "time_export",
      actorId: auth.context.profile.id,
      ipAddress,
      maxRequests: 25,
    });
    if (rateLimited) return rateLimited;

    const csv = await exportTimeEntriesCsv({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      filters: {
        organisationId,
        contractorProfileId,
        status: sp.get("status") ?? undefined,
        from: sp.get("from") ?? undefined,
        to: sp.get("to") ?? undefined,
      },
      ipAddress,
    });

    const dateStamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="tolione-time-entries-${dateStamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

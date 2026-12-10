import { NextResponse, type NextRequest } from "next/server";
import {
  enforcePortalRateLimit,
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { exportReportCsv } from "@/lib/portal/phase5-reports";
import { REPORT_TYPES, type ReportType } from "@/lib/validations/portal-phase5";

export async function GET(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const rawType = (sp.get("type") ?? "deadlines").trim();
  if (!(REPORT_TYPES as readonly string[]).includes(rawType)) {
    return NextResponse.json(
      { error: "Invalid report type. Use deadlines, hours, or grants." },
      { status: 400 }
    );
  }

  const organisationId = sp.get("organisationId") ?? undefined;
  if (organisationId && !isValidUuid(organisationId)) {
    return NextResponse.json({ error: "Invalid organisation filter." }, { status: 400 });
  }

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const rateLimited = await enforcePortalRateLimit({
      prefix: "report_export",
      actorId: auth.context.profile.id,
      ipAddress,
      maxRequests: 25,
    });
    if (rateLimited) return rateLimited;

    const reportType = rawType as ReportType;
    const csv = await exportReportCsv({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      reportType,
      filters: {
        organisationId,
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
        "Content-Disposition": `attachment; filename="tolione-report-${reportType}-${dateStamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

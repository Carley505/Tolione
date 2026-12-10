import { NextResponse, type NextRequest } from "next/server";
import {
  enforcePortalRateLimit,
  getRequestAuditMeta,
  mapPortalErrorResponse,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { exportAuditLogCsv } from "@/lib/portal/phase4-governance";

export async function GET(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const rateLimited = await enforcePortalRateLimit({
      prefix: "audit_export",
      actorId: auth.context.profile.id,
      ipAddress,
      maxRequests: 25,
    });
    if (rateLimited) return rateLimited;

    const csv = await exportAuditLogCsv({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      filters: {
        actionFilter: searchParams.get("action") ?? undefined,
        entityTypeFilter: searchParams.get("entityType") ?? undefined,
      },
      ipAddress,
    });

    const dateStamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="tolione-audit-log-${dateStamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

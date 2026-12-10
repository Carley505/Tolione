import { NextResponse, type NextRequest } from "next/server";
import {
  enforcePortalRateLimit,
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { exportSingleInvoiceCsv } from "@/lib/portal/phase5-billing";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = await requireApiPortalSession(["admin", "client"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid invoice ID." }, { status: 400 });
  }

  try {
    const { ipAddress } = getRequestAuditMeta(request);
    const rateLimited = await enforcePortalRateLimit({
      prefix: "invoice_export",
      actorId: auth.context.profile.id,
      ipAddress,
      maxRequests: 30,
    });
    if (rateLimited) return rateLimited;

    const { filename, csv } = await exportSingleInvoiceCsv({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      invoiceId: id,
      ipAddress,
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

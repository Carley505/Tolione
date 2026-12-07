import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updateInvoiceRecord } from "@/lib/portal/phase5-billing";
import { updateInvoiceSchema } from "@/lib/validations/portal-phase5";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid invoice ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updateInvoiceSchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const invoice = await updateInvoiceRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      invoiceId: id,
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, invoice });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

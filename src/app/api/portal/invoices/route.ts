import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createInvoiceRecord } from "@/lib/portal/phase5-billing";
import { createInvoiceSchema } from "@/lib/validations/portal-phase5";

export async function GET() {
  const auth = await requireApiPortalSession(["admin", "client"]);
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.context.supabase
    .from("invoices")
    .select(
      "id, organisation_id, invoice_number, currency_code, subtotal_minor, total_minor, status, issued_at, due_at, paid_at, notes, payment_reference, created_at"
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, invoices: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createInvoiceSchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const result = await createInvoiceRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

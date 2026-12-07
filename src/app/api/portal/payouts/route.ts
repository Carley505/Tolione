import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createPayoutRecord } from "@/lib/portal/phase5-billing";
import { createPayoutSchema } from "@/lib/validations/portal-phase5";

export async function GET() {
  const auth = await requireApiPortalSession(["admin", "contractor"]);
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.context.supabase
    .from("payouts")
    .select(
      "id, contractor_profile_id, currency_code, amount_minor, period_start, period_end, status, paid_at, reference_note, created_at"
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, payouts: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createPayoutSchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const payout = await createPayoutRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, payout }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

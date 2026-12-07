import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createGrantRecord } from "@/lib/portal/phase5-grants";
import { createGrantSchema } from "@/lib/validations/portal-phase5";

export async function GET() {
  const auth = await requireApiPortalSession();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.context.supabase
    .from("grants")
    .select(
      "id, organisation_id, funder_name, opportunity_title, amount_minor, currency_code, deadline_at, next_report_at, stage, lead_writer_id, program_notes, submission_reference, submitted_at, decision_at, eligibility_checklist, risk_flags, created_at"
    )
    .is("deleted_at", null)
    .order("deadline_at", { ascending: true, nullsFirst: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, grants: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin", "staff"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createGrantSchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const grant = await createGrantRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, grant }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

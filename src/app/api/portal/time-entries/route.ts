import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { createTimeEntryRecord } from "@/lib/portal/phase5-time";
import { createTimeEntrySchema } from "@/lib/validations/portal-phase5";

export async function GET() {
  const auth = await requireApiPortalSession(["admin", "staff", "contractor"]);
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.context.supabase
    .from("time_entries")
    .select(
      "id, contractor_profile_id, organisation_id, task_id, work_date, duration_minutes, notes, status, review_notes, submitted_at, reviewed_by, reviewed_at, payout_id, created_at"
    )
    .is("deleted_at", null)
    .order("work_date", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, timeEntries: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiPortalSession(["admin", "contractor"]);
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, createTimeEntrySchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const timeEntry = await createTimeEntryRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, timeEntry }, { status: 201 });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

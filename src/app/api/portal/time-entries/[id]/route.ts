import { NextResponse, type NextRequest } from "next/server";
import {
  getRequestAuditMeta,
  isValidUuid,
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { updateTimeEntryRecord } from "@/lib/portal/phase5-time";
import { updateTimeEntrySchema } from "@/lib/validations/portal-phase5";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiPortalSession(["admin", "staff", "contractor"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid time entry ID." }, { status: 400 });
  }

  const body = await parseJsonWithSchema(request, updateTimeEntrySchema);
  if (!body.ok) return body.response;

  try {
    const { origin, ipAddress } = getRequestAuditMeta(request);
    const timeEntry = await updateTimeEntryRecord({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      timeEntryId: id,
      input: body.data,
      origin,
      ipAddress,
    });
    return NextResponse.json({ ok: true, timeEntry });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

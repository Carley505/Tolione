import { NextResponse, type NextRequest } from "next/server";
import {
  mapPortalErrorResponse,
  parseJsonWithSchema,
  requireApiPortalSession,
} from "@/lib/portal/api-helpers";
import { markUserNotificationsRead } from "@/lib/portal/phase4-governance";
import { getPortalNotificationsFeed } from "@/lib/portal/phase4-queries";
import { markNotificationsSchema } from "@/lib/validations/portal-phase4";

export async function GET() {
  const auth = await requireApiPortalSession();
  if (!auth.ok) return auth.response;

  const feed = await getPortalNotificationsFeed(
    auth.context.supabase,
    auth.context.profile.id
  );
  return NextResponse.json({ ok: true, ...feed });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiPortalSession();
  if (!auth.ok) return auth.response;

  const body = await parseJsonWithSchema(request, markNotificationsSchema);
  if (!body.ok) return body.response;

  try {
    await markUserNotificationsRead({
      supabase: auth.context.supabase,
      actor: { id: auth.context.profile.id, role: auth.context.profile.role },
      notificationId: body.data.notificationId,
      markAllRead: body.data.markAllRead,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return mapPortalErrorResponse(err);
  }
}

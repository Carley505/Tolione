import { NextResponse, type NextRequest } from "next/server";
import {
  extractClientIp,
  getPortalSessionContext,
  recordAuditEvent,
} from "@/lib/auth/portal";
import {
  PORTAL_LAST_ACTIVITY_COOKIE,
  resolveRequestOrigin,
} from "@/lib/auth/session-rules";
import { createPortalServerClient } from "@/lib/supabase/ssr";

export async function POST(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const requestOrigin = resolveRequestOrigin(request);
  const reason = requestUrl.searchParams.get("reason")?.trim();
  const isIdleTimeout = reason === "idle_timeout";

  const context = await getPortalSessionContext();
  const supabase = await createPortalServerClient();

  if (context.status === "authenticated") {
    await recordAuditEvent({
      actorId: context.profile.id,
      actorRole: context.profile.role,
      action: isIdleTimeout ? "portal_idle_timeout_signout" : "portal_sign_out",
      entityType: "auth_session",
      entityId: context.profile.id,
      metadata: { aal: context.aal },
      ipAddress: extractClientIp(request.headers),
    });
  }

  await supabase.auth.signOut();

  const targetPath = isIdleTimeout
    ? "/portal/login?reason=idle_timeout"
    : "/portal/login?reason=signed_out";

  const expectsJson =
    request.headers.get("accept")?.includes("application/json") ?? false;

  const response = expectsJson
    ? NextResponse.json({ ok: true, redirectTo: targetPath })
    : NextResponse.redirect(new URL(targetPath, requestOrigin), 303);

  response.cookies.delete({
    name: PORTAL_LAST_ACTIVITY_COOKIE,
    path: "/",
  });

  return response;
}

import { NextResponse, type NextRequest } from "next/server";
import {
  extractClientIp,
  getActivePortalProfileByUserId,
  recordAuditEvent,
} from "@/lib/auth/portal";
import {
  PORTAL_LAST_ACTIVITY_COOKIE,
  resolveRequestOrigin,
  sanitizePortalRedirectPath,
} from "@/lib/auth/session-rules";
import { createPortalServerClient } from "@/lib/supabase/ssr";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const requestOrigin = resolveRequestOrigin(request);
  const code = requestUrl.searchParams.get("code")?.trim();
  const safeNext = sanitizePortalRedirectPath(
    requestUrl.searchParams.get("next"),
    "/portal"
  );

  if (!code) {
    return NextResponse.redirect(
      new URL("/portal/login?reason=invalid_link", requestOrigin)
    );
  }

  const supabase = await createPortalServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data?.user) {
    return NextResponse.redirect(
      new URL("/portal/login?reason=expired_link", requestOrigin)
    );
  }

  const { profile, isOffboarded } = await getActivePortalProfileByUserId(
    data.user.id
  );
  const clientIp = extractClientIp(request.headers);

  if (!profile || isOffboarded) {
    await supabase.auth.signOut();
    await recordAuditEvent({
      actorId: null,
      actorRole: null,
      action: "portal_callback_rejected_inactive",
      entityType: "auth_session",
      entityId: data.user.id,
      metadata: { reason: "missing_or_offboarded_profile" },
      ipAddress: clientIp,
    });
    return NextResponse.redirect(
      new URL("/portal/login?reason=account_inactive", requestOrigin)
    );
  }

  await recordAuditEvent({
    actorId: profile.id,
    actorRole: profile.role,
    action: "portal_auth_callback_verified",
    entityType: "auth_session",
    entityId: profile.id,
    metadata: { destination: safeNext },
    ipAddress: clientIp,
  });

  const redirectResponse = NextResponse.redirect(
    new URL(safeNext, requestOrigin)
  );
  redirectResponse.cookies.set(PORTAL_LAST_ACTIVITY_COOKIE, String(Date.now()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
  return redirectResponse;
}

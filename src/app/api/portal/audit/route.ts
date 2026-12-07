import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  extractClientIp,
  getPortalSessionContext,
  recordAuditEvent,
} from "@/lib/auth/portal";
import { PORTAL_LAST_ACTIVITY_COOKIE } from "@/lib/auth/session-rules";

const portalAuditEventSchema = z.object({
  event: z.enum([
    "portal_sign_in",
    "portal_password_set",
    "portal_mfa_enrolled",
    "portal_mfa_verified",
  ]),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = portalAuditEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Unsupported audit event" }, { status: 400 });
  }

  const context = await getPortalSessionContext();
  if (context.status !== "authenticated") {
    return NextResponse.json(
      {
        error:
          context.status === "offboarded"
            ? "This portal account is inactive or offboarded."
            : "Authentication required.",
      },
      { status: 401 }
    );
  }

  if (
    (parsed.data.event === "portal_mfa_enrolled" ||
      parsed.data.event === "portal_mfa_verified") &&
    context.aal !== "aal2"
  ) {
    return NextResponse.json(
      { error: "MFA verification has not reached aal2." },
      { status: 403 }
    );
  }

  await recordAuditEvent({
    actorId: context.profile.id,
    actorRole: context.profile.role,
    action: parsed.data.event,
    entityType: "auth_session",
    entityId: context.profile.id,
    metadata: {
      aal: context.aal,
      requiresMfa: context.requiresMfa,
    },
    ipAddress: extractClientIp(request.headers),
  });

  const response = NextResponse.json({
    ok: true,
    role: context.profile.role,
    aal: context.aal,
    mfaSatisfied: context.mfaSatisfied,
  });

  response.cookies.set(PORTAL_LAST_ACTIVITY_COOKIE, String(Date.now()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/portal",
    maxAge: 60 * 60 * 24,
  });

  return response;
}

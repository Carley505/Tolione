import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import {
  extractClientIp,
  getPortalSessionContext,
  type PortalSessionState,
} from "@/lib/auth/portal";
import { resolveRequestOrigin, type PortalRole } from "@/lib/auth/session-rules";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import { checkDurableRateLimit } from "@/lib/spam";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export type AuthenticatedPortalContext = Extract<
  PortalSessionState,
  { status: "authenticated" }
>;

export async function requireApiPortalSession(
  allowedRoles?: readonly PortalRole[]
): Promise<
  | { ok: true; context: AuthenticatedPortalContext }
  | { ok: false; response: NextResponse }
> {
  const context = await getPortalSessionContext();

  if (context.status !== "authenticated") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            context.status === "offboarded"
              ? "This account is inactive or offboarded."
              : "Authentication required.",
        },
        { status: 401 }
      ),
    };
  }

  if (!context.mfaSatisfied) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Two-factor authentication (AAL2) is required." },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(context.profile.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "You do not have permission to perform this action." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, context };
}

export async function parseJsonWithSchema<TSchema extends z.ZodTypeAny>(
  request: NextRequest,
  schema: TSchema
): Promise<
  | { ok: true; data: z.infer<TSchema> }
  | { ok: false; response: NextResponse }
> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 }),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid input.";
    return {
      ok: false,
      response: NextResponse.json(
        { error: firstIssue, issues: parsed.error.flatten().fieldErrors },
        { status: 400 }
      ),
    };
  }

  return { ok: true, data: parsed.data };
}

export function mapPortalErrorResponse(err: unknown): NextResponse {
  if (err instanceof PortalActionError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message =
    err instanceof Error ? err.message : "Unexpected server error.";
  return NextResponse.json({ error: message }, { status: 500 });
}

export function getRequestAuditMeta(request: NextRequest) {
  return {
    origin: resolveRequestOrigin(request),
    ipAddress: extractClientIp(request.headers),
  };
}

export async function enforcePortalRateLimit(params: {
  prefix: string;
  actorId: string;
  ipAddress: string | null;
  maxRequests?: number;
  windowMs?: number;
}): Promise<NextResponse | null> {
  const bucketKey = `portal:${params.prefix}:${params.actorId}:${params.ipAddress ?? "unknown"}`;
  const check = await checkDurableRateLimit(bucketKey, {
    maxRequests: params.maxRequests ?? 30,
    windowMs: params.windowMs ?? 10 * 60 * 1000,
  });
  if (check.allowed) return null;

  return NextResponse.json(
    {
      error: "Rate limit exceeded for sensitive exports or downloads. Please wait and retry.",
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(check.retryAfterSeconds),
      },
    }
  );
}

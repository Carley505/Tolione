import { NextResponse } from "next/server";
import type { z } from "zod";
import type { EmailDeliveryResult } from "@/lib/email/resend";
import { checkDurableRateLimit, verifyFormSubmissionGuard } from "@/lib/spam";
import { PersistenceConfigError } from "@/lib/supabase/server";

export interface PublicFormBase {
  website?: string;
  formToken?: string;
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

export interface HandleSubmissionOptions<T extends PublicFormBase> {
  request: Request;
  rateLimitPrefix: string;
  schema: z.ZodType<T>;
  persist: (parsed: T) => Promise<{ id: string }>;
  sendEmail: (parsed: T, recordId: string) => Promise<EmailDeliveryResult>;
  nowMs?: number;
}

export async function handlePublicFormSubmission<T extends PublicFormBase>({
  request,
  rateLimitPrefix,
  schema,
  persist,
  sendEmail,
  nowMs,
}: HandleSubmissionOptions<T>): Promise<NextResponse> {
  const clientIp = extractClientIp(request.headers);
  const rateCheck = await checkDurableRateLimit(`${rateLimitPrefix}:${clientIp}`, {
    nowMs,
  });

  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        error: "Too many submissions from your connection. Please wait a few minutes and try again.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateCheck.retryAfterSeconds),
        },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_JSON",
        error: "Invalid request format.",
      },
      { status: 400 }
    );
  }

  const parsedResult = schema.safeParse(rawBody);
  if (!parsedResult.success) {
    const flattened = parsedResult.error.flatten();
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION_ERROR",
        error: "Please check the highlighted form fields.",
        fieldErrors: flattened.fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsedResult.data;
  const spamCheck = verifyFormSubmissionGuard(
    {
      honeypot: data.website,
      formToken: data.formToken,
    },
    nowMs
  );

  if (!spamCheck.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: "SPAM_CHECK_FAILED",
        error: "Unable to verify form submission. Please refresh the page and try again.",
      },
      { status: 400 }
    );
  }

  let recordId: string;
  try {
    const saved = await persist(data);
    recordId = saved.id;
  } catch (err) {
    if (err instanceof PersistenceConfigError) {
      return NextResponse.json(
        {
          ok: false,
          code: "SERVICE_NOT_CONFIGURED",
          error:
            "Form storage is not configured yet in this environment. Please set Supabase credentials.",
        },
        { status: 503 }
      );
    }

    console.error(`[${rateLimitPrefix}] Persistence failure:`, err);
    return NextResponse.json(
      {
        ok: false,
        code: "PERSISTENCE_ERROR",
        error: "We could not save your submission right now. Please try again shortly.",
      },
      { status: 500 }
    );
  }

  const emailResult = await sendEmail(data, recordId);
  if (!emailResult.sent) {
    console.warn(
      `[${rateLimitPrefix}] Record ${recordId} saved, email delivery skipped/failed: ${emailResult.reason ?? "unknown"}`
    );
  }

  return NextResponse.json(
    {
      ok: true,
      id: recordId,
      emailSent: emailResult.sent,
      emailReason: emailResult.sent ? undefined : emailResult.reason,
    },
    { status: 201 }
  );
}

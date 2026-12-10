import { createHmac, timingSafeEqual } from "node:crypto";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const MIN_SUBMIT_DELAY_MS = 1500;
const MAX_TOKEN_AGE_MS = 1000 * 60 * 60 * 12; // 12 hours

function getSigningSecret(): string | null {
  return process.env.FORM_SIGNING_SECRET?.trim() || null;
}

function signTimestamp(timestamp: number, secret: string): string {
  return createHmac("sha256", secret).update(String(timestamp)).digest("hex");
}

export function createFormToken(nowMs = Date.now()): string {
  const secret = getSigningSecret();
  if (!secret) {
    // Unsigned timestamp fallback when FORM_SIGNING_SECRET is not configured yet
    return `${nowMs}.unsigned`;
  }
  const sig = signTimestamp(nowMs, secret);
  return `${nowMs}.${sig}`;
}

export interface SpamCheckResult {
  ok: boolean;
  reason?: string;
}

export function verifyFormSubmissionGuard(
  params: {
    honeypot?: string;
    formToken?: string;
  },
  nowMs = Date.now()
): SpamCheckResult {
  if (params.honeypot && params.honeypot.trim().length > 0) {
    return { ok: false, reason: "spam_honeypot_triggered" };
  }

  if (!params.formToken) {
    return { ok: false, reason: "missing_form_token" };
  }

  const parts = params.formToken.split(".");
  if (parts.length !== 2) {
    return { ok: false, reason: "invalid_form_token" };
  }

  const issuedAt = Number(parts[0]);
  const providedSig = parts[1];
  if (!Number.isFinite(issuedAt) || issuedAt <= 0) {
    return { ok: false, reason: "invalid_form_timestamp" };
  }

  const secret = getSigningSecret();
  if (secret) {
    const expectedSig = signTimestamp(issuedAt, secret);
    const providedBuf = Buffer.from(providedSig);
    const expectedBuf = Buffer.from(expectedSig);
    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return { ok: false, reason: "invalid_form_signature" };
    }
  } else if (providedSig !== "unsigned") {
    return { ok: false, reason: "invalid_form_signature" };
  }

  const elapsed = nowMs - issuedAt;
  if (elapsed < MIN_SUBMIT_DELAY_MS) {
    return { ok: false, reason: "submitted_too_quickly" };
  }

  if (elapsed > MAX_TOKEN_AGE_MS) {
    return { ok: false, reason: "form_token_expired" };
  }

  return { ok: true };
}

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();

export function checkRateLimit(
  key: string,
  options: { maxRequests?: number; windowMs?: number; nowMs?: number } = {}
): { allowed: boolean; retryAfterSeconds: number } {
  const maxRequests = options.maxRequests ?? 5;
  const windowMs = options.windowMs ?? 10 * 60 * 1000;
  const nowMs = options.nowMs ?? Date.now();

  const existing = rateBuckets.get(key) ?? { timestamps: [] };
  const recent = existing.timestamps.filter((ts) => nowMs - ts < windowMs);

  if (recent.length >= maxRequests) {
    const oldest = recent[0];
    const retryAfterMs = Math.max(1000, windowMs - (nowMs - oldest));
    rateBuckets.set(key, { timestamps: recent });
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recent.push(nowMs);
  rateBuckets.set(key, { timestamps: recent });

  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimitStore(): void {
  rateBuckets.clear();
}

function hasSupabaseServiceEnv(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return Boolean(
    url &&
      key &&
      !url.includes("your-project-ref") &&
      !key.includes("your-supabase-service-role-key")
  );
}

/**
 * Serverless-durable sliding-window rate limiter backed by `public.api_rate_limits`
 * (service_role only), gracefully falling back to local memory for unit tests or offline dev.
 */
export async function checkDurableRateLimit(
  key: string,
  options: { maxRequests?: number; windowMs?: number; nowMs?: number } = {}
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const maxRequests = options.maxRequests ?? 5;
  const windowMs = options.windowMs ?? 10 * 60 * 1000;

  if (options.nowMs !== undefined || !hasSupabaseServiceEnv()) {
    return checkRateLimit(key, options);
  }

  try {
    const nowMs = Date.now();
    const serviceClient = getSupabaseServiceClient();
    const { data: existing, error: readErr } = await serviceClient
      .from("api_rate_limits")
      .select("hit_timestamps")
      .eq("bucket_key", key)
      .maybeSingle();

    if (readErr) {
      return checkRateLimit(key, { maxRequests, windowMs, nowMs });
    }

    const rawTimestamps = Array.isArray(existing?.hit_timestamps)
      ? existing.hit_timestamps.map(Number).filter((ts) => Number.isFinite(ts))
      : [];
    const recent = rawTimestamps.filter((ts) => nowMs - ts < windowMs);

    if (recent.length >= maxRequests) {
      const oldest = recent[0] ?? nowMs;
      const retryAfterMs = Math.max(1000, windowMs - (nowMs - oldest));
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    recent.push(nowMs);
    const { error: upsertErr } = await serviceClient
      .from("api_rate_limits")
      .upsert(
        {
          bucket_key: key,
          hit_timestamps: recent,
        },
        { onConflict: "bucket_key" }
      );

    if (upsertErr) {
      return checkRateLimit(key, { maxRequests, windowMs, nowMs });
    }

    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    return checkRateLimit(key, options);
  }
}

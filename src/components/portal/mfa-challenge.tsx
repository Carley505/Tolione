"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { QrCode, RefreshCw, ShieldCheck } from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatPortalRoleLabel, type PortalRole } from "@/lib/auth/session-rules";
import { createPortalBrowserClient } from "@/lib/supabase/client";

interface MfaChallengeProps {
  userEmail: string | null;
  role: PortalRole;
  existingFactorId: string | null;
}

export function MfaChallenge({
  userEmail,
  role,
  existingFactorId,
}: MfaChallengeProps) {
  const router = useRouter();
  const [factorId, setFactorId] = React.useState<string | null>(existingFactorId);
  const [qrCodeUrl, setQrCodeUrl] = React.useState<string | null>(null);
  const [manualSecret, setManualSecret] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [loadingSetup, setLoadingSetup] = React.useState(!existingFactorId);
  const [verifying, setVerifying] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const isEnrollmentMode = !existingFactorId;

  const runTotpEnrollment = React.useCallback(
    async (): Promise<
      | { ok: true; factorId: string; qrCodeUrl: string; manualSecret: string }
      | { ok: false; error: string }
    > => {
      const supabase = createPortalBrowserClient();
      const { data: listed } = await supabase.auth.mfa.listFactors();

      if (listed?.all) {
        const unverifiedTotpFactors = listed.all.filter(
          (factor) => factor.factor_type === "totp" && factor.status !== "verified"
        );
        for (const staleFactor of unverifiedTotpFactors) {
          await supabase.auth.mfa.unenroll({ factorId: staleFactor.id });
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Tolione GS Authenticator",
      });

      if (error || !data) {
        return {
          ok: false,
          error:
            error?.message || "Unable to initialize authenticator setup. Please retry.",
        };
      }

      return {
        ok: true,
        factorId: data.id,
        qrCodeUrl: data.totp.qr_code,
        manualSecret: data.totp.secret,
      };
    },
    []
  );

  React.useEffect(() => {
    if (existingFactorId) {
      return;
    }
    let cancelled = false;
    void runTotpEnrollment()
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setErrorMessage(result.error);
        } else {
          setFactorId(result.factorId);
          setQrCodeUrl(result.qrCodeUrl);
          setManualSecret(result.manualSecret);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage("Unable to initialize authenticator setup right now.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingSetup(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [existingFactorId, runTotpEnrollment]);

  async function handleRegenerateQr() {
    setLoadingSetup(true);
    setErrorMessage(null);
    try {
      const result = await runTotpEnrollment();
      if (!result.ok) {
        setErrorMessage(result.error);
      } else {
        setFactorId(result.factorId);
        setQrCodeUrl(result.qrCodeUrl);
        setManualSecret(result.manualSecret);
      }
    } catch {
      setErrorMessage("Unable to initialize authenticator setup right now.");
    } finally {
      setLoadingSetup(false);
    }
  }

  async function handleVerify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const normalizedCode = code.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(normalizedCode)) {
      setErrorMessage("Enter the 6-digit code from your authenticator app.");
      return;
    }

    if (!factorId) {
      setErrorMessage("Authenticator factor is not ready yet. Reload and try again.");
      return;
    }

    setVerifying(true);
    try {
      const supabase = createPortalBrowserClient();
      const { data: challengeData, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId });

      if (challengeError || !challengeData?.id) {
        setErrorMessage(
          challengeError?.message || "Could not create MFA challenge. Try again."
        );
        return;
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code: normalizedCode,
      });

      if (verifyError) {
        setErrorMessage("That 6-digit code did not match or expired. Try the newest code.");
        return;
      }

      const auditResponse = await fetch("/api/portal/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: isEnrollmentMode ? "portal_mfa_enrolled" : "portal_mfa_verified",
        }),
      });

      if (!auditResponse.ok) {
        setErrorMessage("MFA verified, but session confirmation failed. Please refresh.");
        return;
      }

      router.replace("/portal");
    } catch {
      setErrorMessage("Unable to verify MFA code right now. Please try again.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <Card className="w-full max-w-lg border-border-soft bg-white">
      <CardHeader className="space-y-2 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-mist text-blue-strong">
            {isEnrollmentMode ? (
              <QrCode className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <Badge variant="mist">
            {formatPortalRoleLabel(role)} • MFA Required (AAL2)
          </Badge>
        </div>

        <h1 className="font-heading text-2xl font-bold tracking-tight text-navy">
          {isEnrollmentMode
            ? "Enroll two-factor authentication"
            : "Enter two-factor verification code"}
        </h1>
        <CardDescription>
          {isEnrollmentMode
            ? `Tolione GS requires TOTP two-factor authentication for ${formatPortalRoleLabel(role).toLowerCase()} accounts${userEmail ? ` (${userEmail})` : ""}.`
            : `Verify your identity with your authenticator app before entering the ${formatPortalRoleLabel(role).toLowerCase()} workspace.`}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-800"
          >
            {errorMessage}
          </div>
        )}

        {isEnrollmentMode && (
          <div className="space-y-3 rounded-xl border border-border-soft bg-mist/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy">
              Step 1 — Scan QR code in Google Authenticator, 1Password, or Authy
            </p>

            {loadingSetup ? (
              <div
                aria-busy="true"
                className="flex h-44 w-44 items-center justify-center rounded-lg border border-border-soft bg-white text-xs text-muted-ink"
              >
                Generating QR code...
              </div>
            ) : qrCodeUrl ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="inline-flex w-fit rounded-lg border border-border-soft bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrCodeUrl}
                    alt="TOTP authenticator QR code"
                    className="h-40 w-40"
                  />
                </div>
                {manualSecret && (
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-xs font-medium text-navy">
                      Or enter setup key manually:
                    </p>
                    <code className="block break-all rounded-lg border border-border-soft bg-white px-3 py-2 font-mono text-xs text-ink">
                      {manualSecret}
                    </code>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleRegenerateQr()}
                      className="px-2"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Regenerate setup key
                    </Button>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}

        <form onSubmit={handleVerify} noValidate className="space-y-4">
          <FormField
            id="mfa-code"
            label={
              isEnrollmentMode
                ? "Step 2 — Enter 6-digit verification code"
                : "6-digit authenticator code"
            }
            required
          >
            <Input
              id="mfa-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="123456"
              aria-invalid={Boolean(errorMessage)}
            />
          </FormField>

          <Button
            type="submit"
            size="lg"
            disabled={verifying || loadingSetup || !factorId}
            className="w-full"
          >
            {verifying ? "Verifying..." : "Verify & enter portal"}
          </Button>
        </form>

        <div className="flex items-center justify-between border-t border-border-soft pt-4 text-xs text-muted-ink">
          <span>Signed in as {userEmail ?? "active user"}</span>
          <form action="/api/portal/signout" method="post">
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}

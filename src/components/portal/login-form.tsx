"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ShieldAlert } from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { sanitizePortalRedirectPath } from "@/lib/auth/session-rules";
import { createPortalBrowserClient } from "@/lib/supabase/client";

interface LoginFormProps {
  initialReason?: string;
  nextPath?: string;
}

const REASON_MESSAGES: Record<string, { tone: "info" | "warn"; text: string }> = {
  signed_out: {
    tone: "info",
    text: "You have signed out of the Tolione GS portal.",
  },
  idle_timeout: {
    tone: "warn",
    text: "Your portal session signed out automatically after inactivity. Sign in again to continue.",
  },
  account_inactive: {
    tone: "warn",
    text: "This portal account is inactive or offboarded. Contact Tolione GS administration if you need access.",
  },
  invalid_link: {
    tone: "warn",
    text: "That invite or verification link is invalid. Ask an administrator to issue a fresh invite.",
  },
  expired_link: {
    tone: "warn",
    text: "That invite or verification link has expired. Ask an administrator to send a new invite link.",
  },
};

export function LoginForm({ initialReason, nextPath }: LoginFormProps) {
  const router = useRouter();
  const safeNext = sanitizePortalRedirectPath(nextPath, "/portal");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const reasonBanner = initialReason ? REASON_MESSAGES[initialReason] : undefined;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setErrorMessage("Enter both your invited email address and password.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createPortalBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (signInError) {
        setErrorMessage(
          "Invalid email or password, or your invite has not been activated yet."
        );
        return;
      }

      const auditResponse = await fetch("/api/portal/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "portal_sign_in" }),
      });

      if (!auditResponse.ok) {
        await supabase.auth.signOut();
        setErrorMessage(
          auditResponse.status === 401
            ? "This portal account is inactive or offboarded. Contact Tolione GS support."
            : "Unable to verify portal access right now. Please try again."
        );
        return;
      }

      const auditPayload = (await auditResponse.json()) as {
        mfaSatisfied?: boolean;
      };

      const destination =
        auditPayload.mfaSatisfied === false ? "/portal/mfa" : safeNext;
      router.replace(destination);
    } catch {
      setErrorMessage("Unable to sign in right now. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-md border-border-soft bg-white">
      <CardHeader className="space-y-2 pb-4">
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-mist text-blue-strong">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-navy">
          Sign in to Tolione GS Portal
        </h1>
        <CardDescription>
          Invite-only workspace for active clients, contractors, staff, and administrators.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {reasonBanner && (
          <div
            role="status"
            className={
              reasonBanner.tone === "warn"
                ? "flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
                : "flex items-start gap-2.5 rounded-lg border border-border-soft bg-mist p-3.5 text-sm text-navy"
            }
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{reasonBanner.text}</p>
          </div>
        )}

        {errorMessage && (
          <div
            id="portal-login-error"
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-800"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField id="portal-email" label="Work email" required>
            <Input
              id="portal-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@organisation.org"
              aria-invalid={Boolean(errorMessage)}
            />
          </FormField>

          <FormField id="portal-password" label="Password" required>
            <Input
              id="portal-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(errorMessage)}
            />
          </FormField>

          <Button
            type="submit"
            size="lg"
            disabled={submitting}
            className="w-full"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <div className="border-t border-border-soft pt-4 text-xs leading-relaxed text-muted-ink">
          <p>
            Public registration is disabled. Need portal access or a new invite link?{" "}
            <Link
              href="/contact"
              prefetch={false}
              className="font-semibold text-blue-strong underline underline-offset-4 hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
            >
              Contact Tolione GS
            </Link>
            .
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

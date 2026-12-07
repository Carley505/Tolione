"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createPortalBrowserClient } from "@/lib/supabase/client";

interface SetPasswordFormProps {
  userEmail: string | null;
  requiresMfa: boolean;
}

const MIN_PASSWORD_LENGTH = 12;

export function SetPasswordForm({ userEmail, requiresMfa }: SetPasswordFormProps) {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(
        `Choose a password with at least ${MIN_PASSWORD_LENGTH} characters.`
      );
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createPortalBrowserClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMessage(error.message || "Unable to update your password.");
        return;
      }

      await fetch("/api/portal/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "portal_password_set" }),
      });

      router.replace(requiresMfa ? "/portal/mfa" : "/portal");
    } catch {
      setErrorMessage("Unable to save password right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-md border-border-soft bg-white">
      <CardHeader className="space-y-2 pb-4">
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-mist text-blue-strong">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-navy">
          Set your portal password
        </h1>
        <CardDescription>
          {userEmail
            ? `Finish activating your invited account for ${userEmail}.`
            : "Finish activating your invited portal account."}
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

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField
            id="new-password"
            label="New password"
            required
            hint={`Use at least ${MIN_PASSWORD_LENGTH} characters with a mix of letters, numbers, and symbols.`}
          >
            <Input
              id="new-password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby="new-password-hint"
              aria-invalid={Boolean(errorMessage)}
            />
          </FormField>

          <FormField id="confirm-password" label="Confirm password" required>
            <Input
              id="confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              aria-invalid={Boolean(errorMessage)}
            />
          </FormField>

          <Button
            type="submit"
            size="lg"
            disabled={submitting}
            className="w-full"
          >
            {submitting
              ? "Saving password..."
              : requiresMfa
                ? "Save password & continue to MFA"
                : "Save password & enter portal"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

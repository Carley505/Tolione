"use client";

import * as React from "react";
import { Check, Copy, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface InviteFeedbackState {
  recipientEmail: string;
  inviteUrl: string;
  emailSent: boolean;
  emailReason?: string;
}

interface InviteBannerProps {
  invite: InviteFeedbackState | null;
  onDismiss?: () => void;
}

export function InviteBanner({ invite, onDismiss }: InviteBannerProps) {
  const [copied, setCopied] = React.useState(false);

  if (!invite) return null;

  async function handleCopy() {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-3 rounded-xl border border-blue/30 bg-mist p-4 text-sm text-navy"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2.5">
          <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-strong" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">
              {invite.emailSent
                ? `Invitation email sent to ${invite.recipientEmail}`
                : `Portal invite link created for ${invite.recipientEmail}`}
            </p>
            {!invite.emailSent && (
              <p className="text-xs text-muted-ink">
                Email delivery was skipped or sandbox-restricted
                {invite.emailReason ? ` (${invite.emailReason})` : ""}. Copy and send this single-use
                activation link securely:
              </p>
            )}
          </div>
        </div>
        {onDismiss && (
          <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
            Dismiss
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <code className="block min-w-0 flex-1 break-all rounded-lg border border-border-soft bg-white px-3 py-2 font-mono text-xs text-ink">
          {invite.inviteUrl}
        </code>
        <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy()}>
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy link
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

interface IdleTimeoutGuardProps {
  timeoutMinutes: number;
}

const WARNING_WINDOW_SECONDS = 120;

export function IdleTimeoutGuard({ timeoutMinutes }: IdleTimeoutGuardProps) {
  const router = useRouter();
  const timeoutMs = timeoutMinutes * 60_000;
  const lastActivityRef = React.useRef<number>(0);
  const signingOutRef = React.useRef(false);
  const [secondsRemaining, setSecondsRemaining] = React.useState<number | null>(
    null
  );

  const performIdleSignOut = React.useCallback(async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    try {
      await fetch("/api/portal/signout?reason=idle_timeout", {
        method: "POST",
        headers: { Accept: "application/json" },
      });
    } finally {
      router.replace("/portal/login?reason=idle_timeout");
    }
  }, [router]);

  const markActive = React.useCallback(() => {
    lastActivityRef.current = Date.now();
    setSecondsRemaining(null);
    router.refresh();
  }, [router]);

  React.useEffect(() => {
    lastActivityRef.current = Date.now();

    const onActivity = () => {
      if (!signingOutRef.current) {
        lastActivityRef.current = Date.now();
        setSecondsRemaining((prev) => (prev === null ? null : null));
      }
    };

    const events: Array<keyof WindowEventMap> = [
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    for (const evt of events) {
      window.addEventListener(evt, onActivity, { passive: true });
    }

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remainingSec = Math.ceil((timeoutMs - elapsed) / 1000);
      if (remainingSec <= 0) {
        void performIdleSignOut();
      } else if (remainingSec <= WARNING_WINDOW_SECONDS) {
        setSecondsRemaining(remainingSec);
      } else {
        setSecondsRemaining((prev) => (prev === null ? null : null));
      }
    }, 15_000);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, onActivity);
      }
      window.clearInterval(interval);
    };
  }, [performIdleSignOut, timeoutMs]);

  if (secondsRemaining === null) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
        <p>
          For security, your portal session will sign out automatically in{" "}
          <span className="font-semibold">{secondsRemaining} seconds</span> due
          to inactivity.
        </p>
      </div>
      <Button type="button" size="sm" variant="secondary" onClick={markActive}>
        Keep session active
      </Button>
    </div>
  );
}

import "server-only";

import { io } from "next/cache";
import { redirect } from "next/navigation";
import * as React from "react";
import { Suspense } from "react";
import { PortalWorkspaceFrame } from "@/components/portal/portal-frame";
import { Card, CardHeader } from "@/components/ui/card";
import { requirePortalSession, type PortalSessionState } from "@/lib/auth/portal";
import { resolvePortalIdleTimeoutMinutes, type PortalRole } from "@/lib/auth/session-rules";

type AuthenticatedContext = Extract<PortalSessionState, { status: "authenticated" }>;

interface PortalPageGuardProps {
  allowedRoles?: readonly PortalRole[];
  fallbackTitle: string;
  render: (context: AuthenticatedContext) => Promise<React.ReactNode> | React.ReactNode;
}

async function GuardedPortalContent({
  allowedRoles,
  render,
}: Omit<PortalPageGuardProps, "fallbackTitle">) {
  await io();
  const context = await requirePortalSession();

  if (allowedRoles && !allowedRoles.includes(context.profile.role)) {
    redirect("/portal");
  }

  return (
    <PortalWorkspaceFrame
      profile={context.profile}
      aal={context.aal}
      idleTimeoutMinutes={resolvePortalIdleTimeoutMinutes()}
    >
      {await render(context)}
    </PortalWorkspaceFrame>
  );
}

export function PortalPageGuard({
  allowedRoles,
  fallbackTitle,
  render,
}: PortalPageGuardProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <Card className="border-border-soft bg-white">
            <CardHeader>
              <p className="font-heading text-xl font-bold text-navy">{fallbackTitle}</p>
            </CardHeader>
          </Card>
        </div>
      }
    >
      <GuardedPortalContent allowedRoles={allowedRoles} render={render} />
    </Suspense>
  );
}

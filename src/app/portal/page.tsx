import type { Metadata } from "next";
import * as React from "react";
import { Suspense } from "react";
import { PortalShell } from "@/components/portal/portal-shell";
import { Card, CardHeader } from "@/components/ui/card";
import { getPortalDashboardSummary, requirePortalSession } from "@/lib/auth/portal";
import { resolvePortalIdleTimeoutMinutes } from "@/lib/auth/session-rules";

export const metadata: Metadata = {
  title: "Workspace",
  robots: { index: false, follow: false },
};

async function PortalContent() {
  const context = await requirePortalSession();
  const summary = await getPortalDashboardSummary(context);

  return (
    <PortalShell
      profile={context.profile}
      aal={context.aal}
      requiresMfa={context.requiresMfa}
      idleTimeoutMinutes={resolvePortalIdleTimeoutMinutes()}
      summary={summary}
    />
  );
}

export default function PortalHomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <Card className="border-border-soft bg-white">
            <CardHeader>
              <p className="font-heading text-xl font-bold text-navy">
                Loading secure portal workspace...
              </p>
            </CardHeader>
          </Card>
        </div>
      }
    >
      <PortalContent />
    </Suspense>
  );
}

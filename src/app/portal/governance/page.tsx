import type { Metadata } from "next";
import * as React from "react";
import { GovernanceHub } from "@/components/portal/governance-hub";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { getPortalGovernanceWorkspace } from "@/lib/portal/phase4-queries";

export const metadata: Metadata = {
  title: "Internal Governance",
  robots: { index: false, follow: false },
};

export default function PortalGovernancePage() {
  return (
    <PortalPageGuard
      allowedRoles={["admin"]}
      fallbackTitle="Loading internal governance workspace..."
      render={async (context) => {
        const summary = await getPortalGovernanceWorkspace(context.supabase, {
          id: context.profile.id,
          role: context.profile.role,
        });
        return (
          <GovernanceHub
            summary={summary}
            viewerTimezone={context.profile.timezone}
          />
        );
      }}
    />
  );
}

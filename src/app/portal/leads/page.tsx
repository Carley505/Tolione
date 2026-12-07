import type { Metadata } from "next";
import * as React from "react";
import { LeadsManager } from "@/components/portal/leads-manager";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { getPortalLeadsList } from "@/lib/portal/phase3-queries";

export const metadata: Metadata = {
  title: "Discovery Leads",
  robots: { index: false, follow: false },
};

export default function PortalLeadsPage() {
  return (
    <PortalPageGuard
      allowedRoles={["admin"]}
      fallbackTitle="Loading discovery leads..."
      render={async (context) => {
        const leads = await getPortalLeadsList(context.supabase);
        return (
          <LeadsManager
            leads={leads}
            viewerTimezone={context.profile.timezone}
          />
        );
      }}
    />
  );
}

import type { Metadata } from "next";
import * as React from "react";
import { ContractorsHub } from "@/components/portal/contractors-hub";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { getPortalContractorsHub } from "@/lib/portal/phase3-queries";

export const metadata: Metadata = {
  title: "Contractors",
  robots: { index: false, follow: false },
};

export default function PortalContractorsPage() {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "staff"]}
      fallbackTitle="Loading contractors hub..."
      render={async (context) => {
        const { contractors, applications } = await getPortalContractorsHub(
          context.supabase,
          context.profile.role
        );
        return (
          <ContractorsHub
            role={context.profile.role}
            contractors={contractors}
            applications={applications}
            viewerTimezone={context.profile.timezone}
          />
        );
      }}
    />
  );
}

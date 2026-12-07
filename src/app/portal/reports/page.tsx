import type { Metadata } from "next";
import * as React from "react";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { ReportsHub } from "@/components/portal/reports-hub";
import { isValidUuid } from "@/lib/portal/api-helpers";
import { generateReportsWorkspaceData } from "@/lib/portal/phase5-reports";

export const metadata: Metadata = {
  title: "Reports",
  robots: { index: false, follow: false },
};

export default function PortalReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    organisationId?: string;
    from?: string;
    to?: string;
  }>;
}) {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "staff"]}
      fallbackTitle="Loading operational and grant reports..."
      render={async (context) => {
        const resolved = await searchParams;
        const organisationId =
          resolved.organisationId && isValidUuid(resolved.organisationId)
            ? resolved.organisationId
            : undefined;
        const from = resolved.from?.trim() || undefined;
        const to = resolved.to?.trim() || undefined;

        const data = await generateReportsWorkspaceData(
          context.supabase,
          { id: context.profile.id, role: context.profile.role },
          { organisationId, from, to }
        );

        return (
          <ReportsHub
            data={data}
            viewerTimezone={context.profile.timezone}
            initialOrganisationId={organisationId ?? ""}
            initialFrom={from ?? ""}
            initialTo={to ?? ""}
          />
        );
      }}
    />
  );
}

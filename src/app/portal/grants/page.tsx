import type { Metadata } from "next";
import * as React from "react";
import { GrantsPipeline } from "@/components/portal/grants-pipeline";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { isValidUuid } from "@/lib/portal/api-helpers";
import { getPortalGrantsWorkspace } from "@/lib/portal/phase5-queries";

export const metadata: Metadata = {
  title: "Grants & Evidence",
  robots: { index: false, follow: false },
};

export default function PortalGrantsPage({
  searchParams,
}: {
  searchParams: Promise<{ grant?: string }>;
}) {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "staff", "contractor", "client"]}
      fallbackTitle="Loading grants pipeline..."
      render={async (context) => {
        const resolved = await searchParams;
        const initialSelectedGrantId =
          resolved.grant && isValidUuid(resolved.grant)
            ? resolved.grant
            : undefined;

        const data = await getPortalGrantsWorkspace(
          context.supabase,
          context.profile.role
        );

        return (
          <GrantsPipeline
            role={context.profile.role}
            viewerTimezone={context.profile.timezone}
            organisations={data.organisations}
            grants={data.grants}
            participantsByOrgId={data.participantsByOrgId}
            vaultDocsByOrgId={data.vaultDocsByOrgId}
            initialSelectedGrantId={initialSelectedGrantId}
          />
        );
      }}
    />
  );
}

import type { Metadata } from "next";
import * as React from "react";
import { EngagementsManager } from "@/components/portal/engagements-manager";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { getPortalEngagementsWorkspace } from "@/lib/portal/phase4-queries";

export const metadata: Metadata = {
  title: "Engagements & Templates",
  robots: { index: false, follow: false },
};

export default function PortalEngagementsPage() {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "staff", "client"]}
      fallbackTitle="Loading engagements workspace..."
      render={async (context) => {
        const data = await getPortalEngagementsWorkspace(
          context.supabase,
          context.profile.role
        );
        return (
          <EngagementsManager
            role={context.profile.role}
            viewerTimezone={context.profile.timezone}
            organisations={data.organisations}
            engagements={data.engagements}
            templates={data.templates}
          />
        );
      }}
    />
  );
}

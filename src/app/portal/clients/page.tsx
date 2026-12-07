import type { Metadata } from "next";
import * as React from "react";
import { ClientsManager } from "@/components/portal/clients-manager";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { formatPortalRoleLabel } from "@/lib/auth/session-rules";
import { getPortalClientsList } from "@/lib/portal/phase3-queries";

export const metadata: Metadata = {
  title: "Client Organisations",
  robots: { index: false, follow: false },
};

export default function PortalClientsPage() {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "staff", "client"]}
      fallbackTitle="Loading client organisations..."
      render={async (context) => {
        const organisations = await getPortalClientsList(context.supabase);
        return (
          <ClientsManager
            organisations={organisations}
            canCreate={context.profile.role === "admin"}
            viewerRoleLabel={formatPortalRoleLabel(context.profile.role)}
          />
        );
      }}
    />
  );
}

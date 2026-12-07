import type { Metadata } from "next";
import { notFound } from "next/navigation";
import * as React from "react";
import { ClientDetailWorkspace } from "@/components/portal/client-detail-workspace";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { isValidUuid } from "@/lib/portal/api-helpers";
import { getPortalClientDetail } from "@/lib/portal/phase3-queries";

export const metadata: Metadata = {
  title: "Client Workspace",
  robots: { index: false, follow: false },
};

export default function PortalClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "staff", "client"]}
      fallbackTitle="Loading client organisation details..."
      render={async (context) => {
        const { id } = await params;
        if (!isValidUuid(id)) {
          notFound();
        }

        const detail = await getPortalClientDetail(
          context.supabase,
          id,
          context.profile.role
        );
        if (!detail) {
          notFound();
        }

        return (
          <ClientDetailWorkspace
            role={context.profile.role}
            organisation={detail.organisation}
            initialInternalNotes={detail.internalNotes}
            contacts={detail.contacts}
            memberships={detail.memberships}
            assignments={detail.assignments}
            teamOptions={detail.teamOptions}
          />
        );
      }}
    />
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import * as React from "react";
import { ContractorDetailWorkspace } from "@/components/portal/contractor-detail-workspace";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { isValidUuid } from "@/lib/portal/api-helpers";
import { getPortalContractorDetail } from "@/lib/portal/phase3-queries";

export const metadata: Metadata = {
  title: "Contractor Record",
  robots: { index: false, follow: false },
};

export default function PortalContractorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <PortalPageGuard
      allowedRoles={["admin"]}
      fallbackTitle="Loading contractor record..."
      render={async (context) => {
        const { id } = await params;
        if (!isValidUuid(id)) {
          notFound();
        }

        const detail = await getPortalContractorDetail(context.supabase, id);
        if (!detail) {
          notFound();
        }

        return (
          <ContractorDetailWorkspace
            contractor={detail.contractor}
            profile={detail.profile}
            adminRecord={detail.adminRecord}
            assignments={detail.assignments}
            viewerTimezone={context.profile.timezone}
          />
        );
      }}
    />
  );
}

import type { Metadata } from "next";
import * as React from "react";
import { BillingHub } from "@/components/portal/billing-hub";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { getPortalBillingWorkspace } from "@/lib/portal/phase5-queries";

export const metadata: Metadata = {
  title: "Billing & Invoices",
  robots: { index: false, follow: false },
};

export default function PortalBillingPage() {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "client"]}
      fallbackTitle="Loading billing and invoices workspace..."
      render={async (context) => {
        const data = await getPortalBillingWorkspace(
          context.supabase,
          context.profile.role
        );

        return (
          <BillingHub
            role={context.profile.role}
            viewerTimezone={context.profile.timezone}
            organisations={data.organisations}
            invoices={data.invoices}
            payouts={data.payouts}
            contractorsForPayouts={data.contractorsForPayouts}
          />
        );
      }}
    />
  );
}

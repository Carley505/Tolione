import type { Metadata } from "next";
import { notFound } from "next/navigation";
import * as React from "react";
import { InvoicePrintView } from "@/components/portal/invoice-print-view";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { isValidUuid } from "@/lib/portal/api-helpers";
import { getPortalInvoiceDetail } from "@/lib/portal/phase5-queries";

export const metadata: Metadata = {
  title: "Invoice Statement",
  robots: { index: false, follow: false },
};

export default function PortalInvoicePrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "client"]}
      fallbackTitle="Loading invoice statement..."
      render={async (context) => {
        const { id } = await params;
        if (!isValidUuid(id)) {
          notFound();
        }

        const detail = await getPortalInvoiceDetail(context.supabase, id);
        if (!detail) {
          notFound();
        }

        return (
          <InvoicePrintView
            invoice={detail.invoice}
            organisation={detail.organisation}
            viewerTimezone={context.profile.timezone}
          />
        );
      }}
    />
  );
}

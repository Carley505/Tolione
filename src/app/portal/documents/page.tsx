import type { Metadata } from "next";
import * as React from "react";
import { DocumentsVault } from "@/components/portal/documents-vault";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { getPortalDocumentsWorkspace } from "@/lib/portal/phase4-queries";

export const metadata: Metadata = {
  title: "Document Vault",
  robots: { index: false, follow: false },
};

export default function PortalDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "staff", "contractor", "client"]}
      fallbackTitle="Loading private document vault..."
      render={async (context) => {
        const resolvedParams = await searchParams;
        const initialTab =
          resolvedParams.tab === "requests" ? "requests" : "vault";

        const data = await getPortalDocumentsWorkspace(context.supabase);
        return (
          <DocumentsVault
            role={context.profile.role}
            viewerTimezone={context.profile.timezone}
            organisations={data.organisations}
            documents={data.documents}
            requests={data.requests}
            initialTab={initialTab}
          />
        );
      }}
    />
  );
}

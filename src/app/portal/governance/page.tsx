import type { Metadata } from "next";
import * as React from "react";
import { GovernanceHub } from "@/components/portal/governance-hub";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { getPortalGovernanceWorkspace } from "@/lib/portal/phase4-queries";

export const metadata: Metadata = {
  title: "Internal Governance",
  robots: { index: false, follow: false },
};

export default function PortalGovernancePage() {
  return (
    <PortalPageGuard
      allowedRoles={["admin"]}
      fallbackTitle="Loading internal governance workspace..."
      render={async (context) => {
        const [summary, orgsRes, leadsRes, appsRes] = await Promise.all([
          getPortalGovernanceWorkspace(context.supabase, {
            id: context.profile.id,
            role: context.profile.role,
          }),
          context.supabase
            .from("organisations")
            .select("id, name")
            .is("deleted_at", null)
            .order("name", { ascending: true })
            .limit(100),
          context.supabase
            .from("leads")
            .select("id, organisation_name, contact_name, email, anonymized_at")
            .is("anonymized_at", null)
            .order("created_at", { ascending: false })
            .limit(100),
          context.supabase
            .from("contractor_applications")
            .select("id, full_name, email, anonymized_at")
            .is("anonymized_at", null)
            .order("created_at", { ascending: false })
            .limit(100),
        ]);

        const privacyDirectory = {
          organisations: (orgsRes.data ?? []).map((o) => ({
            id: String(o.id),
            name: String(o.name),
          })),
          leads: (leadsRes.data ?? []).map((l) => ({
            id: String(l.id),
            label: `${String(l.organisation_name)} (${String(l.contact_name)} · ${String(l.email)})`,
          })),
          applications: (appsRes.data ?? []).map((a) => ({
            id: String(a.id),
            label: `${String(a.full_name)} (${String(a.email)})`,
          })),
        };

        return (
          <GovernanceHub
            summary={summary}
            viewerTimezone={context.profile.timezone}
            privacyDirectory={privacyDirectory}
          />
        );
      }}
    />
  );
}

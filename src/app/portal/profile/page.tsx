import type { Metadata } from "next";
import * as React from "react";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { ProfileSettingsForm } from "@/components/portal/profile-settings-form";
import { getPortalOverviewMetrics } from "@/lib/portal/phase3-queries";

export const metadata: Metadata = {
  title: "Profile Settings",
  robots: { index: false, follow: false },
};

export default function PortalProfilePage() {
  return (
    <PortalPageGuard
      fallbackTitle="Loading profile settings..."
      render={async (context) => {
        const metrics = await getPortalOverviewMetrics(
          context.supabase,
          context.profile.role,
          context.profile.id
        );

        return (
          <ProfileSettingsForm
            profile={{
              id: context.profile.id,
              full_name: context.profile.full_name,
              email: context.profile.email,
              role: context.profile.role,
              timezone: context.profile.timezone,
            }}
            contractor={metrics.ownContractor}
          />
        );
      }}
    />
  );
}

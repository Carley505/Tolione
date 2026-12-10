import type { Metadata } from "next";
import * as React from "react";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { SettingsHub } from "@/components/portal/settings-hub";
import {
  listAdminPosts,
  listPortalUsersDirectory,
} from "@/lib/portal/phase6-settings";

export const metadata: Metadata = {
  title: "Portal Settings & CMS",
  robots: { index: false, follow: false },
};

export default function PortalSettingsPage() {
  return (
    <PortalPageGuard
      allowedRoles={["admin"]}
      fallbackTitle="Loading portal settings and CMS..."
      render={async (context) => {
        const actor = {
          id: context.profile.id,
          role: context.profile.role,
        };
        const [initialUsers, initialPosts] = await Promise.all([
          listPortalUsersDirectory(context.supabase, actor),
          listAdminPosts(context.supabase, actor),
        ]);

        return (
          <SettingsHub
            initialUsers={initialUsers}
            initialPosts={initialPosts}
            currentUserId={context.profile.id}
            viewerTimezone={context.profile.timezone}
          />
        );
      }}
    />
  );
}

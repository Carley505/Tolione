import type { Metadata } from "next";
import * as React from "react";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { TimeTracker } from "@/components/portal/time-tracker";
import { getPortalTimeWorkspace } from "@/lib/portal/phase5-queries";

export const metadata: Metadata = {
  title: "Time & Approvals",
  robots: { index: false, follow: false },
};

export default function PortalTimePage() {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "staff", "contractor"]}
      fallbackTitle="Loading time tracking workspace..."
      render={async (context) => {
        const data = await getPortalTimeWorkspace(
          context.supabase,
          context.profile.role,
          context.profile.id
        );

        return (
          <TimeTracker
            role={context.profile.role}
            viewerTimezone={context.profile.timezone}
            organisations={data.organisations}
            tasks={data.tasks}
            timeEntries={data.timeEntries}
            ownPayouts={data.ownPayouts}
          />
        );
      }}
    />
  );
}

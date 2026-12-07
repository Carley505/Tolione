import type { Metadata } from "next";
import * as React from "react";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { TasksWorkspace } from "@/components/portal/tasks-workspace";
import { isValidUuid } from "@/lib/portal/api-helpers";
import { getPortalTasksWorkspace } from "@/lib/portal/phase4-queries";

export const metadata: Metadata = {
  title: "Tasks & Deadlines",
  robots: { index: false, follow: false },
};

export default function PortalTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ task?: string }>;
}) {
  return (
    <PortalPageGuard
      allowedRoles={["admin", "staff", "contractor"]}
      fallbackTitle="Loading tasks and deadlines..."
      render={async (context) => {
        const resolvedParams = await searchParams;
        const selectedTaskId =
          resolvedParams.task && isValidUuid(resolvedParams.task)
            ? resolvedParams.task
            : undefined;

        const data = await getPortalTasksWorkspace(context.supabase);
        return (
          <TasksWorkspace
            role={context.profile.role}
            currentUserId={context.profile.id}
            viewerTimezone={context.profile.timezone}
            organisations={data.organisations}
            engagements={data.engagements}
            tasks={data.tasks}
            comments={data.comments}
            participantsByOrg={data.participantsByOrg}
            initialSelectedTaskId={selectedTaskId}
          />
        );
      }}
    />
  );
}

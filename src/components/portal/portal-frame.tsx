"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CheckCheck, LogOut, ShieldCheck } from "lucide-react";
import { IdleTimeoutGuard } from "@/components/portal/idle-timeout-guard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatPortalRoleLabel,
  type AuthenticatorAssuranceLevel,
  type PortalRole,
} from "@/lib/auth/session-rules";
import { formatDateInTimezone } from "@/lib/formatters";
import type { PortalNotificationRow } from "@/lib/portal/phase4-queries";
import { cn } from "@/lib/utils";

interface PortalWorkspaceFrameProps {
  profile: {
    full_name: string;
    email: string;
    role: PortalRole;
    timezone: string;
  };
  aal: AuthenticatorAssuranceLevel;
  idleTimeoutMinutes: number;
  notifications?: PortalNotificationRow[];
  unreadNotificationCount?: number;
  children: React.ReactNode;
}

interface PortalNavItem {
  href: string;
  label: string;
  roles: PortalRole[];
}

const PORTAL_NAV_ITEMS: PortalNavItem[] = [
  {
    href: "/portal",
    label: "Overview",
    roles: ["admin", "staff", "contractor", "client"],
  },
  {
    href: "/portal/leads",
    label: "Leads",
    roles: ["admin"],
  },
  {
    href: "/portal/clients",
    label: "Clients",
    roles: ["admin", "staff"],
  },
  {
    href: "/portal/clients",
    label: "My Organisation",
    roles: ["client"],
  },
  {
    href: "/portal/contractors",
    label: "Contractors",
    roles: ["admin", "staff"],
  },
  {
    href: "/portal/engagements",
    label: "Engagements",
    roles: ["admin", "staff"],
  },
  {
    href: "/portal/engagements",
    label: "Projects",
    roles: ["client"],
  },
  {
    href: "/portal/tasks",
    label: "Tasks",
    roles: ["admin", "staff", "contractor"],
  },
  {
    href: "/portal/grants",
    label: "Grants",
    roles: ["admin", "staff", "contractor", "client"],
  },
  {
    href: "/portal/documents",
    label: "Documents",
    roles: ["admin", "staff", "contractor", "client"],
  },
  {
    href: "/portal/time",
    label: "Time",
    roles: ["admin", "staff"],
  },
  {
    href: "/portal/time",
    label: "Time & Payouts",
    roles: ["contractor"],
  },
  {
    href: "/portal/billing",
    label: "Billing & Payouts",
    roles: ["admin"],
  },
  {
    href: "/portal/billing",
    label: "Invoices",
    roles: ["client"],
  },
  {
    href: "/portal/reports",
    label: "Reports",
    roles: ["admin", "staff"],
  },
  {
    href: "/portal/governance",
    label: "Governance",
    roles: ["admin"],
  },
  {
    href: "/portal/settings",
    label: "Settings",
    roles: ["admin"],
  },
  {
    href: "/portal/profile",
    label: "Profile & Onboarding",
    roles: ["contractor"],
  },
  {
    href: "/portal/profile",
    label: "Profile",
    roles: ["admin", "staff", "client"],
  },
];

export function PortalWorkspaceFrame({
  profile,
  aal,
  idleTimeoutMinutes,
  notifications = [],
  unreadNotificationCount = 0,
  children,
}: PortalWorkspaceFrameProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [markingRead, setMarkingRead] = React.useState(false);

  const visibleNavItems = PORTAL_NAV_ITEMS.filter((item) =>
    item.roles.includes(profile.role)
  );

  async function handleMarkNotificationsRead(notificationId?: string) {
    setMarkingRead(true);
    try {
      await fetch("/api/portal/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          notificationId ? { notificationId } : { markAllRead: true }
        ),
      });
      router.refresh();
    } finally {
      setMarkingRead(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 print:space-y-0 print:p-0">
      <IdleTimeoutGuard timeoutMinutes={idleTimeoutMinutes} />

      <div className="rounded-xl border border-border-soft bg-white p-4 shadow-[0_8px_24px_-12px_rgba(0,27,77,0.12)] sm:px-6 print:hidden">
        <div className="flex flex-col gap-4 border-b border-border-soft pb-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">{formatPortalRoleLabel(profile.role)}</Badge>
              <Badge
                variant={aal === "aal2" ? "dark" : "mist"}
                className={
                  aal === "aal2"
                    ? "border-navy bg-navy text-cyan"
                    : undefined
                }
              >
                <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                {aal === "aal2" ? "MFA Verified (AAL2)" : "Session AAL1"}
              </Badge>
            </div>
            <p className="truncate text-sm font-medium text-ink">
              {profile.full_name}{" "}
              <span className="font-normal text-muted-ink">
                ({profile.email} • {profile.timezone})
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              aria-expanded={notifOpen}
              aria-controls="portal-notifications-panel"
              onClick={() => setNotifOpen((prev) => !prev)}
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span>Notifications</span>
              {unreadNotificationCount > 0 && (
                <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-strong px-1.5 text-xs font-bold text-white">
                  {unreadNotificationCount}
                </span>
              )}
            </Button>

            <form action="/api/portal/signout" method="post">
              <Button type="submit" variant="secondary" size="sm">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </form>
          </div>
        </div>

        {notifOpen && (
          <div
            id="portal-notifications-panel"
            role="region"
            aria-label="Recent notifications"
            className="mt-3 space-y-3 rounded-xl border border-border-soft bg-mist/60 p-4 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-navy">
                Notifications ({unreadNotificationCount} unread)
              </p>
              {unreadNotificationCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={markingRead}
                  onClick={() => void handleMarkNotificationsRead()}
                >
                  <CheckCheck className="h-4 w-4" aria-hidden="true" />
                  Mark all read
                </Button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="text-xs text-muted-ink">No recent notifications.</p>
            ) : (
              <ul className="divide-y divide-border-soft rounded-lg border border-border-soft bg-white">
                {notifications.slice(0, 6).map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                  >
                    <Link
                      href={item.target_path}
                      prefetch={false}
                      onClick={() => {
                        setNotifOpen(false);
                        if (!item.read_at) {
                          void handleMarkNotificationsRead(item.id);
                        }
                      }}
                      className={cn(
                        "hover:underline",
                        item.read_at
                          ? "text-muted-ink"
                          : "font-semibold text-navy"
                      )}
                    >
                      {item.title}
                    </Link>
                    <span className="text-muted-ink">
                      {formatDateInTimezone(item.created_at, profile.timezone, true)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <nav
          aria-label="Portal workspace sections"
          className="mt-3 flex flex-wrap items-center gap-1.5"
        >
          {visibleNavItems.map((item) => {
            const active =
              item.href === "/portal"
                ? pathname === "/portal"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-10 items-center rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2",
                  active
                    ? "bg-navy font-semibold text-white"
                    : "text-navy hover:bg-mist"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {children}
    </div>
  );
}

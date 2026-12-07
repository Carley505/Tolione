"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { IdleTimeoutGuard } from "@/components/portal/idle-timeout-guard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatPortalRoleLabel,
  type AuthenticatorAssuranceLevel,
  type PortalRole,
} from "@/lib/auth/session-rules";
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
  children,
}: PortalWorkspaceFrameProps) {
  const pathname = usePathname();
  const visibleNavItems = PORTAL_NAV_ITEMS.filter((item) =>
    item.roles.includes(profile.role)
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <IdleTimeoutGuard timeoutMinutes={idleTimeoutMinutes} />

      <div className="rounded-xl border border-border-soft bg-white p-4 shadow-[0_8px_24px_-12px_rgba(0,27,77,0.12)] sm:px-6">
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

          <form action="/api/portal/signout" method="post" className="shrink-0">
            <Button type="submit" variant="secondary" size="sm">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </form>
        </div>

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

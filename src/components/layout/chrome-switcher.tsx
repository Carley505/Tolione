"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

interface ChromeSwitcherProps {
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}

export function ChromeSwitcher({ header, footer, children }: ChromeSwitcherProps) {
  const pathname = usePathname();
  const isPortalRoute = pathname.startsWith("/portal");

  if (isPortalRoute) {
    return <>{children}</>;
  }

  return (
    <>
      {header}
      <main id="main-content" className="flex-1">
        {children}
      </main>
      {footer}
    </>
  );
}

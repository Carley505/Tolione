import type { Metadata } from "next";
import type * as React from "react";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { ChromeSwitcher } from "@/components/layout/chrome-switcher";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getSiteUrl, SITE_NAME } from "@/lib/site-config";
import "./globals.css";

const outfit = localFont({
  src: "../../node_modules/@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-outfit",
  display: "swap",
});

const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${SITE_NAME} | Nonprofit Bookkeeping, Grants & Management Support`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Accurate books, strong grant applications and practical management support for small and mid-sized nonprofits in North America and East Africa.",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: SITE_NAME,
    title: `${SITE_NAME} | Your nonprofit's trusted back office`,
    description:
      "Accurate books, strong grant applications and practical management support for small and mid-sized nonprofits in North America and East Africa.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | Your nonprofit's trusted back office`,
    description:
      "Accurate books, strong grant applications and practical management support for small and mid-sized nonprofits.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-navy focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-cyan"
        >
          Skip to main content
        </a>
        <ChromeSwitcher header={<SiteHeader />} footer={<SiteFooter />}>
          {children}
        </ChromeSwitcher>
        {process.env.VERCEL === "1" && <Analytics />}
      </body>
    </html>
  );
}

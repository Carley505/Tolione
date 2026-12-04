export const SITE_NAME = "Tolione GS";
export const SITE_LEGAL_NAME = "Tolione GS LLC";
export const SITE_TAGLINE = "Innovate • Deliver • Grow";

export const DEFAULT_SITE_URL = "https://tolione.example";

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) {
    return DEFAULT_SITE_URL;
  }
  return configured.replace(/\/+$/, "");
}

/**
 * Empty placeholder blocks (testimonials, unapproved client lists, team bios,
 * unconfirmed contact details) are visible in development so the owner can
 * spot what remains to be confirmed, and hidden in production builds.
 */
export function shouldShowPlaceholders(): boolean {
  if (process.env.VERCEL_ENV === "production") {
    return false;
  }
  if (process.env.NODE_ENV === "production") {
    return process.env.NEXT_PUBLIC_SHOW_PLACEHOLDERS === "true";
  }
  return process.env.NEXT_PUBLIC_SHOW_PLACEHOLDERS !== "false";
}

export const NAV_LINKS = [
  { href: "/services", label: "Services" },
  { href: "/who-we-serve", label: "Who We Serve" },
  { href: "/about", label: "About" },
  { href: "/careers", label: "Careers" },
  { href: "/resources", label: "Resources" },
  { href: "/contact", label: "Contact" },
] as const;

export const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy Policy (Draft)" },
  { href: "/terms", label: "Terms of Use (Draft)" },
] as const;

export interface ConfirmedContactDetails {
  email: string | null;
  phone: string | null;
  officeLocation: string | null;
}

export const CONFIRMED_CONTACT: ConfirmedContactDetails = {
  email: null,
  phone: null,
  officeLocation: null,
};

export interface TeamMemberSlot {
  id: string;
  name: string | null;
  role: string | null;
  bio: string | null;
}

export const CONFIRMED_TEAM: TeamMemberSlot[] = [];

export interface TestimonialSlot {
  id: string;
  quote: string | null;
  attribution: string | null;
  organisation: string | null;
}

export const CONFIRMED_TESTIMONIALS: TestimonialSlot[] = [];

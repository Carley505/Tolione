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
  { href: "/services", label: "Services", footerLabel: "Services" },
  { href: "/who-we-serve", label: "Who We Serve", footerLabel: "Who We Serve" },
  { href: "/clients", label: "Clients", footerLabel: "Clients & Impact" },
  { href: "/about", label: "About", footerLabel: "About" },
  { href: "/careers", label: "Careers", footerLabel: "Careers" },
  { href: "/resources", label: "Resources", footerLabel: "Resources" },
  { href: "/contact", label: "Contact", footerLabel: "Contact" },
] as const;

export const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy Policy (Draft)" },
  { href: "/terms", label: "Terms of Use (Draft)" },
] as const;

export interface ConfirmedContactDetails {
  email: string | null;
  phone: string | null;
  whatsappHref: string | null;
  officeLocation: string | null;
}

export const CONFIRMED_CONTACT: ConfirmedContactDetails = {
  email: "oloootienoe@gmail.com",
  phone: "+254 714 350 851",
  whatsappHref: "https://wa.me/254714350851",
  officeLocation: null,
};

export interface TeamRoleProfile {
  id: string;
  role: string;
  credentials?: string;
  focus: string;
}

export const ACTIVE_TEAM_ROLES: TeamRoleProfile[] = [
  {
    id: "finance-grants-lead",
    role: "Finance & Grants Lead",
    credentials: "CPA Part II · QuickBooks Online ProAdvisor · 10+ years experience",
    focus:
      "Brings over a decade of nonprofit fund accounting and multi-country donor grant experience. Leads client engagements, reviews all financial work, and oversees grant budgets and compliance.",
  },
  {
    id: "grant-writing-associates",
    role: "Grant Writing Associates",
    focus:
      "Support funder research, proposal drafting, and application management, working to Tolione GS review standards.",
  },
];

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

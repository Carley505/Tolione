export type SectorIconKey =
  | "food"
  | "advocacy"
  | "community"
  | "pantry"
  | "youth"
  | "water"
  | "climate";

export interface EngagementProfile {
  slug: string;
  title: string;
  shortLabel: string;
  orgType: string;
  countryGroup: "United States" | "Canada" | "Kenya";
  iconKey: SectorIconKey;
  mission: string;
  howWeHelp: string[];
}

export interface CaseStudy {
  slug: string;
  engagementSlug: string;
  clientLabel: string;
  regionLabel: string;
  title: string;
  summary: string;
  challenge: string;
  whatWeDid: string;
  result: string;
  reachValue?: string;
  reachSuffix?: string;
  scopeSummary?: string;
}

export interface ResultHighlight {
  value: string;
  label: string;
}

/**
 * Anonymised engagement portfolio to protect client confidentiality.
 * No client names, logos, domains, cities, or unique program titles are
 * published here; private references can be shared during a discovery call.
 */
export const ENGAGEMENTS: EngagementProfile[] = [
  {
    slug: "engagement-01",
    title: "Regional Food Security Nonprofit",
    shortLabel: "Food Security",
    orgType: "US Nonprofit Organisation",
    countryGroup: "United States",
    iconKey: "food",
    mission:
      "A growing community nonprofit addressing food insecurity through free food distribution, community gardening, food rescue, congregate meals, and emergency food delivery.",
    howWeHelp: [
      "Monthly bookkeeping in QuickBooks Online",
      "Annual financial statements for independent CPA review",
      "Grant research, proposals, and budgets",
      "State grant compliance and reimbursement claims",
      "Funder reporting",
    ],
  },
  {
    slug: "engagement-02",
    title: "Mental Health & Advocacy Affiliate",
    shortLabel: "Mental Health",
    orgType: "US Nonprofit Organisation",
    countryGroup: "United States",
    iconKey: "advocacy",
    mission:
      "A mission-driven nonprofit providing accessible mental health and advocacy services at reduced fees, connecting individuals and families with community resources and support.",
    howWeHelp: [
      "Grant research and applications",
      "Program budgets",
      "Funder correspondence",
    ],
  },
  {
    slug: "engagement-03",
    title: "Cross-Border Community Support Chapter",
    shortLabel: "Community Support",
    orgType: "Kenyan NGO",
    countryGroup: "Kenya",
    iconKey: "community",
    mission:
      "An East African chapter extending a food security and family support mission to local communities through grassroots outreach and structured partnerships.",
    howWeHelp: [
      "Governance and board setup",
      "NGO registration support",
      "Financial policies and budgeting",
    ],
  },
  {
    slug: "engagement-04",
    title: "Community Food Pantry & Youth Meal Program",
    shortLabel: "Food Pantries",
    orgType: "US Nonprofit Organisation",
    countryGroup: "United States",
    iconKey: "pantry",
    mission:
      "A local food pantry running regular mobile food distributions, weekend meal and literacy packs for school children, and referrals to wraparound community support.",
    howWeHelp: [
      "Annual operating budgets",
      "Grant pipeline management",
      "Proposals and letters of inquiry",
      "Funder impact and expenditure reports",
    ],
  },
  {
    slug: "engagement-05",
    title: "Youth Wellness & Recovery Charity",
    shortLabel: "Youth & Recovery",
    orgType: "Canadian Registered Charity",
    countryGroup: "Canada",
    iconKey: "youth",
    mission:
      "A registered charity supporting young adults and youth recovering from addiction, trauma, and mental health challenges through workshops, peer mentorship, and community care.",
    howWeHelp: [
      "Monthly bookkeeping and bank reconciliations in QuickBooks Online",
      "Grant budget vs. actual reporting",
      "Grant writing and a grants team process",
      "Donation receipt review for CRA requirements",
    ],
  },
  {
    slug: "engagement-06",
    title: "Environmental & Clean Water Nonprofit",
    shortLabel: "Clean Water",
    orgType: "US Nonprofit Organisation",
    countryGroup: "United States",
    iconKey: "water",
    mission:
      "A community-led water nonprofit dedicated to protecting, purifying, and preserving water resources through research, clean-water projects, and public education.",
    howWeHelp: [
      "QuickBooks Online setup and chart of accounts",
      "Operating budgets",
      "IRS Form 1023 financial data, bylaws, and policies",
      "Fiscal sponsorship onboarding",
      "Grant research and applications",
    ],
  },
  {
    slug: "engagement-07",
    title: "Climate Resilience & Livelihoods NGO",
    shortLabel: "Climate Action",
    orgType: "Kenyan NGO",
    countryGroup: "Kenya",
    iconKey: "climate",
    mission:
      "A climate action organisation equipping rural communities with practical adaptation skills and locally owned solutions that strengthen incomes and resilience.",
    howWeHelp: [
      "Grant research and applications",
      "Organisational documents for funders",
      "Registration and compliance support for a new Kenyan nonprofit",
    ],
  },
];

export const RESULTS_HIGHLIGHTS: ResultHighlight[] = [
  {
    value: String(ENGAGEMENTS.length),
    label: "client organisations supported",
  },
  {
    value: "3",
    label: "countries served: US, Canada and Kenya",
  },
  {
    value: "100+",
    label: "grant applications and letters of inquiry prepared",
  },
  {
    value: "10+",
    label: "years of nonprofit finance and grants experience on our team",
  },
];

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: "clean-water-foundations",
    engagementSlug: "engagement-06",
    clientLabel: "Environmental & Clean Water Nonprofit",
    regionLabel: "United States",
    title: "Building the finance foundations of a new nonprofit",
    summary:
      "Standing up QuickBooks Online, board governance documents, Form 1023 financial data, and fiscal sponsorship so a newly incorporated water nonprofit could pursue foundation grants.",
    challenge:
      "A newly incorporated nonprofit with a big mission had no accounting system, no IRS determination letter yet, and no way to meet most funders' eligibility rules.",
    whatWeDid:
      "Set up QuickBooks Online and a chart of accounts; built a two-year operating budget; drafted bylaws and a conflict of interest policy for board adoption; prepared the financial sections of the IRS Form 1023; and led conversations with prospective fiscal sponsors through to onboarding.",
    result:
      "The organisation now has clean books, board-approved governance documents, and a fiscal sponsor, allowing it to apply for foundation grants while its 501(c)(3) application is pending.",
  },
  {
    slug: "youth-charity-grant-reporting",
    engagementSlug: "engagement-05",
    clientLabel: "Youth Wellness & Recovery Charity",
    regionLabel: "Canada",
    title: "Grant reporting a funder can trust",
    summary:
      "Reconciling multi-account books and delivering a clear budget vs. actual municipal grant report spanning a newly registered charity and its delivery partner.",
    challenge:
      "A newly registered charity needed to report how a municipal grant, delivered with a partner organisation, had been spent.",
    whatWeDid:
      "Reconciled both bank accounts in QuickBooks Online and prepared a budget vs. actual financial report covering the charity and its partner.",
    result:
      "A clear, funder-ready report, plus monthly books that make the next report quicker to produce.",
  },
  {
    slug: "food-security-audit-ready",
    engagementSlug: "engagement-01",
    clientLabel: "Regional Food Security Nonprofit",
    regionLabel: "United States",
    title: "From grassroots food ministry to audit-ready nonprofit",
    summary:
      "A fast-growing US food security nonprofit was supporting more than 1,000 families with a very small team while applying to many funders and managing a reimbursement-based state grant. We took on their monthly books in QuickBooks Online, prepared year-end financial statements for an independent CPA review, kept their state grant compliant, and built a steady pipeline of state, corporate, and foundation applications.",
    challenge:
      "A fast-growing food nonprofit was applying to many funders and managing a reimbursement-based state grant with a very small team.",
    whatWeDid:
      "Kept monthly books in QuickBooks Online, prepared year-end financial statements for an independent CPA review, managed grant compliance and reimbursement claims, and built a pipeline of state, corporate, and foundation applications.",
    result:
      "Reviewed financial statements to share with funders, reimbursements received on the state grant, and a steady flow of applications.",
    reachValue: "1,000+",
    reachSuffix: "families",
    scopeSummary: "QuickBooks Online · CPA review prep · State grant compliance",
  },
];

export const FEATURED_CASE_STUDY: CaseStudy = CASE_STUDIES[2];

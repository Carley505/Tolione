export interface ClientLogoAsset {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** Optional background color for dark-background marks so tiles blend seamlessly. */
  tileBackground?: string;
  /** True when the image is an icon-only mark that pairs well with the organisation name. */
  iconOnly?: boolean;
  /** True for circular seal logos that read cleanest in a rounded frame. */
  circular?: boolean;
}

export interface ClientProfile {
  slug: string;
  name: string;
  shortWordmark?: {
    primary: string;
    secondary: string;
  };
  location: string;
  countryGroup: "United States" | "Canada" | "Kenya";
  websiteUrl?: string;
  websiteLabel?: string;
  mission: string;
  howWeHelp: string[];
  logo?: ClientLogoAsset;
}

export interface CaseStudy {
  slug: string;
  clientSlug: string;
  clientName: string;
  title: string;
  summary: string;
  challenge: string;
  whatWeDid: string;
  result: string;
}

export interface ResultHighlight {
  value: string;
  label: string;
}

/**
 * Draft client portfolio sourced from the owner's website copy document.
 * Confirm written client display approvals (and Jaya Karbon Kounsel inclusion
 * in the top logo strip / client count) prior to public production launch.
 */
export const CLIENTS: ClientProfile[] = [
  {
    slug: "family-4-eternity",
    name: "Family 4 Eternity",
    location: "Capron, Virginia, USA",
    countryGroup: "United States",
    websiteUrl: "https://family4eternity.org",
    websiteLabel: "family4eternity.org",
    mission:
      "A Virginia nonprofit fighting food insecurity through free food distribution, a community garden and farm, food rescue, congregate meals, and emergency food delivery across Southampton County, Franklin, and neighboring communities.",
    howWeHelp: [
      "Monthly bookkeeping in QuickBooks Online",
      "Annual financial statements for independent CPA review",
      "Grant research, proposals, and budgets",
      "State grant compliance and reimbursement claims",
      "Funder reporting",
    ],
    logo: {
      src: "/clients/family-4-eternity.png",
      alt: "Family 4 Eternity logo",
      width: 1466,
      height: 1800,
    },
  },
  {
    slug: "f4e-advocacy",
    name: "F4E Advocacy",
    shortWordmark: {
      primary: "F4E",
      secondary: "Advocacy",
    },
    location: "Southampton County, Virginia, USA",
    countryGroup: "United States",
    websiteUrl: "https://family4eternity.org/f4eadvocacy",
    websiteLabel: "family4eternity.org/f4eadvocacy",
    mission:
      "A sister nonprofit of Family 4 Eternity offering mental health and advocacy services at reduced fees, connecting individuals and families in Western Tidewater with the resources and support they need.",
    howWeHelp: [
      "Grant research and applications",
      "Program budgets",
      "Funder correspondence",
    ],
  },
  {
    slug: "family-4-eternity-international",
    name: "Family 4 Eternity International",
    location: "Kenya",
    countryGroup: "Kenya",
    mission:
      "The Kenyan chapter of Family 4 Eternity, extending its food security and family support mission to communities in Kenya.",
    howWeHelp: [
      "Governance and board setup",
      "NGO registration support",
      "Financial policies and budgeting",
    ],
    logo: {
      src: "/clients/family-4-eternity-international.png",
      alt: "Family 4 Eternity International logo",
      width: 362,
      height: 190,
    },
  },
  {
    slug: "isle-of-wight-community-food-pantry",
    name: "Isle of Wight Community Food Pantry",
    location: "Windsor, Virginia, USA",
    countryGroup: "United States",
    websiteUrl: "https://theisleofwightcommunityfoodpantry.com",
    websiteLabel: "theisleofwightcommunityfoodpantry.com",
    mission:
      'A community food pantry serving Isle of Wight County and nearby communities with monthly mobile food distributions, the "Backpacks of Love" weekend meal and literacy program for school children, and referrals to community support.',
    howWeHelp: [
      "Annual operating budgets",
      "Grant pipeline management",
      "Proposals and letters of inquiry",
      "Funder impact and expenditure reports",
    ],
    logo: {
      src: "/clients/isle-of-wight-food-pantry.jpeg",
      alt: "Isle of Wight Community Food Pantry logo",
      width: 480,
      height: 480,
      circular: true,
    },
  },
  {
    slug: "healthy-aligned-living",
    name: "Healthy Aligned Living",
    location: "Edmonton, Alberta, Canada",
    countryGroup: "Canada",
    websiteUrl: "https://healthyalignedliving.com",
    websiteLabel: "healthyalignedliving.com",
    mission:
      "A registered Canadian charity helping youth aged 14 to 29 heal from addiction, trauma, and mental health challenges through workshops, peer mentorship, and a supportive community.",
    howWeHelp: [
      "Monthly bookkeeping and bank reconciliations in QuickBooks Online",
      "Grant budget vs. actual reporting",
      "Grant writing and a grants team process",
      "Donation receipt review for CRA requirements",
    ],
    logo: {
      src: "/clients/healthy-aligned-living.jpeg",
      alt: "Healthy Aligned Living logo",
      width: 468,
      height: 455,
      tileBackground: "#2D5E40",
    },
  },
  {
    slug: "world-water-solutions",
    name: "World Water Solutions",
    location: "Kurtistown, Hawaiʻi, USA",
    countryGroup: "United States",
    websiteUrl: "https://worldwatersolution.org",
    websiteLabel: "worldwatersolution.org",
    mission:
      "A Native-led water nonprofit working to protect, purify, and preserve water and restore balance between people, water, and food through research, clean-water projects, and community education.",
    howWeHelp: [
      "QuickBooks Online setup and chart of accounts",
      "Operating budgets",
      "IRS Form 1023 financial data, bylaws, and policies",
      "Fiscal sponsorship onboarding",
      "Grant research and applications",
    ],
    logo: {
      src: "/clients/world-water-solutions.jpeg",
      alt: "World Water Solutions logo",
      width: 1600,
      height: 982,
      tileBackground: "#006D47",
    },
  },
  {
    slug: "jaya-karbon-kounsel",
    name: "Jaya Karbon Kounsel",
    location: "Nanyuki, Laikipia County, Kenya",
    countryGroup: "Kenya",
    websiteUrl: "https://jayakarbonkounsel.org",
    websiteLabel: "jayakarbonkounsel.org",
    mission:
      "A climate action nonprofit that trains and equips rural communities with climate knowledge and adaptation skills, promoting community-led, locally owned solutions that help people earn income, cut costs, and build resilient livelihoods.",
    howWeHelp: [
      "Grant research and applications",
      "Organisational documents for funders",
      "Registration and compliance support for a new Kenyan nonprofit",
    ],
    logo: {
      src: "/clients/jaya-karbon-kounsel.png",
      alt: "Jaya Karbon Kounsel logo",
      width: 500,
      height: 500,
      iconOnly: true,
    },
  },
];

export const RESULTS_HIGHLIGHTS: ResultHighlight[] = [
  {
    value: String(CLIENTS.length),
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
    slug: "world-water-solutions",
    clientSlug: "world-water-solutions",
    clientName: "World Water Solutions",
    title: "Building the finance foundations of a new nonprofit",
    summary:
      "Standing up QuickBooks Online, board governance documents, Form 1023 financial data, and fiscal sponsorship so a newly incorporated water nonprofit could pursue foundation grants.",
    challenge:
      "A newly incorporated nonprofit with a big mission had no accounting system, no IRS determination letter yet, and no way to meet most funders' eligibility rules.",
    whatWeDid:
      "Set up QuickBooks Online and a chart of accounts; built a two-year operating budget; drafted bylaws and a conflict of interest policy for board adoption; prepared the financial sections of the IRS Form 1023; and led conversations with prospective fiscal sponsors through to onboarding.",
    result:
      "World Water Solutions now has clean books, board-approved governance documents, and a fiscal sponsor, so it can apply for foundation grants while its 501(c)(3) application is pending.",
  },
  {
    slug: "healthy-aligned-living",
    clientSlug: "healthy-aligned-living",
    clientName: "Healthy Aligned Living",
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
    slug: "family-4-eternity",
    clientSlug: "family-4-eternity",
    clientName: "Family 4 Eternity",
    title: "From grassroots food ministry to audit-ready nonprofit",
    summary:
      "Family 4 Eternity, a fast-growing Virginia nonprofit fighting food insecurity, was supporting more than 1,300 families with a very small team while applying to many funders and managing a reimbursement-based state grant. We took on their monthly books in QuickBooks Online, prepared year-end financial statements for an independent CPA review, kept their state grant compliant, and built a steady pipeline of state, corporate, and foundation applications.",
    challenge:
      "A fast-growing food nonprofit was applying to many funders and managing a reimbursement-based state grant with a very small team.",
    whatWeDid:
      "Kept monthly books in QuickBooks Online, prepared year-end financial statements for an independent CPA review, managed grant compliance and reimbursement claims, and built a pipeline of state, corporate, and foundation applications.",
    result:
      "Reviewed financial statements to share with funders, reimbursements received on the state grant, and a steady flow of applications.",
  },
];

export const FEATURED_CASE_STUDY: CaseStudy = CASE_STUDIES[2];

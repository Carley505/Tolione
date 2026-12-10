import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";

export type ResourceCategory = "Grants" | "Bookkeeping" | "Governance";
export type ResourceKind = "Article" | "Guide";

export interface ResourceItem {
  slug: string;
  title: string;
  summary: string;
  category: ResourceCategory;
  kind: ResourceKind;
  readingTime: string;
  publishedLabel: string;
  isDraftResource: boolean;
  downloadPlaceholderLabel?: string;
  sections: {
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }[];
}

/**
 * Phase 1 structured resource repository.
 * Note: Designed to swap seamlessly to the Supabase `posts` table once
 * admin content editing is introduced in later portal phases.
 */
export const RESOURCES: ResourceItem[] = [
  {
    slug: "grant-readiness-before-you-write",
    title: "Grant Readiness: Five Operational Checks Before You Draft",
    summary:
      "Why strong proposals start with aligned budgets, current registrations, and clear source documentation rather than rushing a deadline.",
    category: "Grants",
    kind: "Article",
    readingTime: "4 min read",
    publishedLabel: "Editorial Starter",
    isDraftResource: false,
    sections: [
      {
        heading: "Start with eligibility and evidence, not prose",
        paragraphs: [
          "Many community organisations spend days drafting a compelling narrative only to discover an eligibility mismatch or a gap between their program budget and their accounting records.",
          "Before drafting any letter of inquiry or full proposal, verify that your mission alignment, geographic scope, registrations, and financial statements support every claim you plan to make.",
        ],
        bullets: [
          "Confirm funder geographic, entity-type, and budget-size eligibility rules.",
          "Check active registration status (such as federal, state, provincial, or chapter registrations).",
          "Ensure program cost estimates match current chart-of-accounts categories.",
          "Gather verifiable program records for every outcome or reach statement.",
        ],
      },
      {
        heading: "Keep books and proposals connected",
        paragraphs: [
          "When grant writers and bookkeepers work in separate silos, restricted grant tracking and post-award reporting become stressful. Keeping budgets, indirect cost allocations, and accounting codes aligned from day one protects both credibility and compliance.",
        ],
      },
    ],
  },
  {
    slug: "restricted-fund-tracking-basics",
    title: "Restricted Fund Tracking Basics for Small Nonprofits",
    summary:
      "Practical habits for separating restricted grant dollars from unrestricted operating funds so board and funder reports always reconcile.",
    category: "Bookkeeping",
    kind: "Guide",
    readingTime: "5 min read",
    publishedLabel: "Guide Preview",
    isDraftResource: false,
    downloadPlaceholderLabel: "[ADD DOWNLOADABLE GUIDE PDF: RESTRICTED FUND TRACKING]",
    sections: [
      {
        heading: "Why commingled cash creates confusion",
        paragraphs: [
          "A healthy overall bank balance can hide a tight unrestricted cash position when restricted grant funds are mixed into general reporting. Funders expect accurate tracking of how restricted awards are spent against approved budget lines.",
        ],
      },
      {
        heading: "Core structure in cloud bookkeeping",
        paragraphs: [
          "Using classes, projects, or dedicated tracking tags inside your accounting system lets you produce fund-level profit-and-loss statements alongside your organisation-wide reports.",
        ],
        bullets: [
          "Record each restricted award against a distinct fund or project tag.",
          "Tie every expense back to an approved source receipt or payroll allocation.",
          "Reconcile bank accounts monthly and review unspent restricted balances.",
          "Maintain an organised audit-preparation folder throughout the year.",
        ],
      },
    ],
  },
  {
    slug: "calm-month-end-and-board-reporting",
    title: "Building a Calm Month-End Close and Board Reporting Cycle",
    summary:
      "A repeatable monthly checklist that brings together bank reconciliations, grant deadlines, and clear board financial updates.",
    category: "Governance",
    kind: "Guide",
    readingTime: "4 min read",
    publishedLabel: "Guide Preview",
    isDraftResource: false,
    downloadPlaceholderLabel: "[ADD DOWNLOADABLE GUIDE PDF: MONTH-END CHECKLIST]",
    sections: [
      {
        heading: "Replace deadline heroics with a shared calendar",
        paragraphs: [
          "Board meetings, funder reports, and monthly closes rarely arrive as surprises—yet without a unified calendar, teams end up scrambling every month.",
          "Combining finance close milestones and grant reporting dates into one predictable cycle keeps leadership informed and flags risks early.",
        ],
        bullets: [
          "Week 1: Gather bank statements, receipts, and payroll summaries.",
          "Week 2: Complete reconciliations and restricted fund allocations.",
          "Week 3: Review grant submission and post-award reporting calendar.",
          "Week 4: Deliver plain-language financial and pipeline updates to leadership.",
        ],
      },
    ],
  },
];

export function parseMarkdownToResourceSections(
  markdown: string,
  fallbackHeading = "Key Takeaways"
): ResourceItem["sections"] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const sections: ResourceItem["sections"] = [];

  let currentHeading = fallbackHeading;
  let paragraphs: string[] = [];
  let bullets: string[] = [];
  let buffer: string[] = [];

  function flushParagraph() {
    if (buffer.length > 0) {
      paragraphs.push(buffer.join(" ").trim());
      buffer = [];
    }
  }

  function flushSection() {
    flushParagraph();
    if (paragraphs.length > 0 || bullets.length > 0) {
      sections.push({
        heading: currentHeading,
        paragraphs,
        ...(bullets.length > 0 ? { bullets } : {}),
      });
    }
    paragraphs = [];
    bullets = [];
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      continue;
    }

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      flushSection();
      currentHeading = headingMatch[1].trim();
      continue;
    }

    const bulletMatch = line.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      bullets.push(bulletMatch[1].trim());
      continue;
    }

    buffer.push(line);
  }

  flushSection();

  if (sections.length === 0 && markdown.trim()) {
    sections.push({
      heading: fallbackHeading,
      paragraphs: [markdown.trim()],
    });
  }

  return sections;
}

function getAnonSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (
    !url ||
    !key ||
    url.includes("your-project-ref") ||
    key.includes("your-supabase")
  ) {
    return null;
  }
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function mapPostRowToResourceItem(row: Record<string, unknown>): ResourceItem {
  const slug = String(row.slug ?? "");
  const title = String(row.title ?? "");
  const categoryRaw = String(row.category ?? "Grants");
  const kindRaw = String(row.kind ?? "Article");
  const guideNote = String(row.guide_document_note ?? "").trim();

  const category: ResourceCategory =
    categoryRaw === "Bookkeeping" || categoryRaw === "Governance"
      ? categoryRaw
      : "Grants";
  const kind: ResourceKind = kindRaw === "Guide" ? "Guide" : "Article";

  return {
    slug,
    title,
    summary: String(row.summary ?? ""),
    category,
    kind,
    readingTime: String(row.reading_time ?? "4 min read"),
    publishedLabel: row.published_at
      ? new Date(String(row.published_at)).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        })
      : "Published Resource",
    isDraftResource: Boolean(guideNote),
    downloadPlaceholderLabel: guideNote || undefined,
    sections: parseMarkdownToResourceSections(String(row.body_markdown ?? ""), title),
  };
}

export async function getPublishedResources(): Promise<ResourceItem[]> {
  "use cache";
  try {
    cacheTag("resources");
    cacheLife("minutes");
  } catch {
    // Direct test runtime outside Next cache scope
  }

  const client = getAnonSupabaseClient();
  if (!client) {
    return RESOURCES;
  }

  const { data, error } = await client
    .from("posts")
    .select(
      "slug, title, summary, category, kind, reading_time, guide_document_note, body_markdown, published_at"
    )
    .eq("published", true)
    .is("deleted_at", null)
    .order("published_at", { ascending: false, nullsFirst: false });

  if (error || !data) {
    return RESOURCES;
  }

  return data.map((row) => mapPostRowToResourceItem(row as Record<string, unknown>));
}

export async function getPublishedResourceBySlug(
  slug: string
): Promise<ResourceItem | undefined> {
  "use cache";
  try {
    cacheTag("resources");
    cacheLife("minutes");
  } catch {
    // Direct test runtime outside Next cache scope
  }

  const client = getAnonSupabaseClient();
  if (!client) {
    return getResourceBySlug(slug);
  }

  const { data, error } = await client
    .from("posts")
    .select(
      "slug, title, summary, category, kind, reading_time, guide_document_note, body_markdown, published_at"
    )
    .eq("slug", slug)
    .eq("published", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    return getResourceBySlug(slug);
  }
  if (!data) {
    return undefined;
  }

  return mapPostRowToResourceItem(data as Record<string, unknown>);
}

export function getAllResources(): ResourceItem[] {
  return RESOURCES;
}

export function getResourceBySlug(slug: string): ResourceItem | undefined {
  return RESOURCES.find((item) => item.slug === slug);
}

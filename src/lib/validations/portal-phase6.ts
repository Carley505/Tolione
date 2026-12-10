import { z } from "zod";

export const POST_CATEGORIES = ["Grants", "Bookkeeping", "Governance"] as const;
export type PostCategory = (typeof POST_CATEGORIES)[number];

export const POST_KINDS = ["Article", "Guide"] as const;
export type PostKind = (typeof POST_KINDS)[number];

export const inviteTeamUserSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address.").max(180),
  fullName: z.string().trim().min(2, "Full name is required.").max(140),
  role: z.enum(["staff", "admin"]),
  timezone: z.string().trim().min(2).max(80).default("UTC"),
});

export type InviteTeamUserInput = z.infer<typeof inviteTeamUserSchema>;

export const updatePortalUserSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.enum(["staff", "admin"]).optional(),
  fullName: z.string().trim().min(2).max(140).optional(),
  timezone: z.string().trim().min(2).max(80).optional(),
});

export type UpdatePortalUserInput = z.infer<typeof updatePortalUserSchema>;

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createPostSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3, "URL slug must be at least 3 characters.")
    .max(120)
    .regex(SLUG_REGEX, "Slug must be lowercase kebab-case (letters, numbers, hyphens)."),
  title: z.string().trim().min(4, "Title is required.").max(180),
  summary: z.string().trim().min(10, "Summary is required.").max(400),
  category: z.enum(POST_CATEGORIES),
  kind: z.enum(POST_KINDS),
  readingTime: z.string().trim().min(2).max(40).default("4 min read"),
  guideDocumentNote: z.string().trim().max(240).default(""),
  bodyMarkdown: z
    .string()
    .trim()
    .min(20, "Article content must be at least 20 characters.")
    .max(20_000),
  published: z.boolean().default(false),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;

export const updatePostSchema = z.object({
  title: z.string().trim().min(4).max(180).optional(),
  summary: z.string().trim().min(10).max(400).optional(),
  category: z.enum(POST_CATEGORIES).optional(),
  kind: z.enum(POST_KINDS).optional(),
  readingTime: z.string().trim().min(2).max(40).optional(),
  guideDocumentNote: z.string().trim().max(240).optional(),
  bodyMarkdown: z.string().trim().min(20).max(20_000).optional(),
  published: z.boolean().optional(),
  softDelete: z.boolean().optional(),
});

export type UpdatePostInput = z.infer<typeof updatePostSchema>;

export const privacyErasureSchema = z.object({
  targetType: z.enum(["lead", "contractor_application"]),
  targetId: z.string().uuid("Select a valid enquiry or application record."),
  reason: z.string().trim().min(4, "Provide an erasure reason for the audit log.").max(300),
});

export type PrivacyErasureInput = z.infer<typeof privacyErasureSchema>;

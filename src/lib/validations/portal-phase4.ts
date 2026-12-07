import { z } from "zod";
import { SERVICE_PILLARS } from "@/lib/validations/portal-phase3";

export const ENGAGEMENT_MODELS = ["retainer", "project", "hourly"] as const;
export type EngagementModel = (typeof ENGAGEMENT_MODELS)[number];

export const ENGAGEMENT_STATUSES = ["draft", "active", "paused", "completed"] as const;
export type EngagementStatus = (typeof ENGAGEMENT_STATUSES)[number];

export const TASK_STATUSES = [
  "todo",
  "in_progress",
  "in_review",
  "done",
  "blocked",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_VISIBILITIES = ["internal", "client_shared"] as const;
export type TaskVisibility = (typeof TASK_VISIBILITIES)[number];

export const TASK_RECURRENCE_RULES = ["weekly", "monthly", "quarterly"] as const;
export type TaskRecurrenceRule = (typeof TASK_RECURRENCE_RULES)[number];

export const DOCUMENT_VISIBILITIES = [
  "admin_only",
  "staff_and_assigned",
  "client_shared",
] as const;
export type DocumentVisibility = (typeof DOCUMENT_VISIBILITIES)[number];

export const DOCUMENT_SCAN_STATUSES = ["pending_scan", "clean", "blocked"] as const;
export type DocumentScanStatus = (typeof DOCUMENT_SCAN_STATUSES)[number];

export const DOCUMENT_REQUEST_STATUSES = [
  "open",
  "submitted",
  "approved",
  "closed",
] as const;
export type DocumentRequestStatus = (typeof DOCUMENT_REQUEST_STATUSES)[number];

export const COMMENT_ENTITY_TYPES = [
  "task",
  "engagement",
  "document_request",
  "grant",
] as const;
export type CommentEntityType = (typeof COMMENT_ENTITY_TYPES)[number];

export const COMMENT_VISIBILITIES = ["internal", "client_shared"] as const;
export type CommentVisibility = (typeof COMMENT_VISIBILITIES)[number];

export const taskBlueprintItemSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).default(""),
  offsetDays: z.number().int().min(0).max(365).default(7),
  recurrenceRule: z.enum(TASK_RECURRENCE_RULES).nullable().default(null),
  visibility: z.enum(TASK_VISIBILITIES).default("internal"),
});

export type TaskBlueprintItem = z.infer<typeof taskBlueprintItemSchema>;

export const createTemplateSchema = z.object({
  name: z.string().trim().min(2, "Template name is required.").max(120),
  servicePillar: z.enum(SERVICE_PILLARS),
  defaultModel: z.enum(ENGAGEMENT_MODELS),
  description: z.string().trim().max(1000).default(""),
  taskBlueprints: z
    .array(taskBlueprintItemSchema)
    .min(1, "Include at least one starter task blueprint.")
    .max(25),
});

export const updateTemplateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  servicePillar: z.enum(SERVICE_PILLARS).optional(),
  defaultModel: z.enum(ENGAGEMENT_MODELS).optional(),
  description: z.string().trim().max(1000).optional(),
  taskBlueprints: z.array(taskBlueprintItemSchema).min(1).max(25).optional(),
  softDelete: z.boolean().optional(),
});

export const createEngagementSchema = z.object({
  organisationId: z.string().uuid("Select a client organisation."),
  title: z.string().trim().min(2, "Engagement title is required.").max(180),
  servicePillar: z.enum(SERVICE_PILLARS),
  engagementModel: z.enum(ENGAGEMENT_MODELS),
  status: z.enum(ENGAGEMENT_STATUSES).default("active"),
  notes: z.string().trim().max(4000).default(""),
  templateId: z.string().uuid().nullable().optional(),
  startDate: z.string().trim().optional().or(z.literal("")),
});

export const updateEngagementSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  servicePillar: z.enum(SERVICE_PILLARS).optional(),
  engagementModel: z.enum(ENGAGEMENT_MODELS).optional(),
  status: z.enum(ENGAGEMENT_STATUSES).optional(),
  notes: z.string().trim().max(4000).optional(),
  softDelete: z.boolean().optional(),
});

export const createTaskSchema = z.object({
  organisationId: z.string().uuid("Select a client organisation."),
  engagementId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2, "Task title is required.").max(180),
  description: z.string().trim().max(4000).default(""),
  assigneeId: z.string().uuid().nullable().optional(),
  backupAssigneeId: z.string().uuid().nullable().optional(),
  reviewerId: z.string().uuid().nullable().optional(),
  dueAt: z.string().trim().nullable().optional(),
  recurrenceRule: z.enum(TASK_RECURRENCE_RULES).nullable().optional(),
  status: z.enum(TASK_STATUSES).default("todo"),
  visibility: z.enum(TASK_VISIBILITIES).default("internal"),
});

export const updateTaskSchema = z.object({
  engagementId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(4000).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  backupAssigneeId: z.string().uuid().nullable().optional(),
  reviewerId: z.string().uuid().nullable().optional(),
  dueAt: z.string().trim().nullable().optional(),
  recurrenceRule: z.enum(TASK_RECURRENCE_RULES).nullable().optional(),
  status: z.enum(TASK_STATUSES).optional(),
  visibility: z.enum(TASK_VISIBILITIES).optional(),
  softDelete: z.boolean().optional(),
});

export const documentUploadMetaSchema = z.object({
  organisationId: z.string().uuid("Select a client organisation."),
  folderPath: z.string().trim().max(120).default("/"),
  title: z.string().trim().min(2, "Document title is required.").max(180),
  visibility: z.enum(DOCUMENT_VISIBILITIES).default("staff_and_assigned"),
  versionNotes: z.string().trim().max(500).default(""),
  documentRequestId: z.string().uuid().optional(),
});

export const updateDocumentSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  folderPath: z.string().trim().max(120).optional(),
  visibility: z.enum(DOCUMENT_VISIBILITIES).optional(),
  scanStatus: z.enum(DOCUMENT_SCAN_STATUSES).optional(),
  softDelete: z.boolean().optional(),
});

export const createDocumentRequestSchema = z.object({
  organisationId: z.string().uuid("Select a client organisation."),
  title: z.string().trim().min(2, "Request title is required.").max(180),
  instructions: z.string().trim().max(3000).default(""),
  assignedTo: z.string().uuid().nullable().optional(),
  dueAt: z.string().trim().nullable().optional(),
});

export const updateDocumentRequestSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  instructions: z.string().trim().max(3000).optional(),
  dueAt: z.string().trim().nullable().optional(),
  status: z.enum(DOCUMENT_REQUEST_STATUSES).optional(),
  fulfilledDocumentId: z.string().uuid().nullable().optional(),
  softDelete: z.boolean().optional(),
});

export const createCommentSchema = z.object({
  organisationId: z.string().uuid(),
  entityType: z.enum(COMMENT_ENTITY_TYPES),
  entityId: z.string().uuid(),
  body: z.string().trim().min(1, "Enter a message before posting.").max(4000),
  visibility: z.enum(COMMENT_VISIBILITIES).default("internal"),
});

export const markNotificationsSchema = z.object({
  notificationId: z.string().uuid().optional(),
  markAllRead: z.boolean().optional(),
});

/**
 * Sanitizes a vault folder string into "/Segment/Sub" without traversal or empty segments.
 */
export function normalizeFolderPath(rawFolder: string | null | undefined): string {
  if (!rawFolder) return "/";
  const segments = rawFolder
    .replace(/\\/g, "/")
    .split("/")
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part !== "." && part !== "..")
    .map((part) => part.replace(/[^a-zA-Z0-9 _-]/g, "").trim())
    .filter(Boolean);

  if (segments.length === 0) return "/";
  return `/${segments.slice(0, 4).join("/")}`.slice(0, 120);
}

/**
 * Computes the next UTC ISO due date for weekly, monthly, or quarterly tasks while clamping
 * month-end overflow cleanly (e.g., Jan 31 + 1 month -> Feb 28/29).
 */
export function computeNextRecurrenceDueDate(
  currentDueIso: string | null | undefined,
  rule: TaskRecurrenceRule,
  fallbackNowIso = new Date().toISOString()
): string {
  const baseDate = currentDueIso ? new Date(currentDueIso) : new Date(fallbackNowIso);
  const validBase = Number.isNaN(baseDate.getTime()) ? new Date(fallbackNowIso) : baseDate;

  if (rule === "weekly") {
    return new Date(validBase.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  }

  const monthsToAdd = rule === "quarterly" ? 3 : 1;
  const startYear = validBase.getUTCFullYear();
  const startMonth = validBase.getUTCMonth();
  const startDay = validBase.getUTCDate();
  const hours = validBase.getUTCHours();
  const minutes = validBase.getUTCMinutes();
  const seconds = validBase.getUTCSeconds();

  const targetMonthIndex = startMonth + monthsToAdd;
  const targetYear = startYear + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = targetMonthIndex % 12;

  const daysInTargetMonth = new Date(
    Date.UTC(targetYear, normalizedMonth + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(startDay, daysInTargetMonth);

  return new Date(
    Date.UTC(targetYear, normalizedMonth, clampedDay, hours, minutes, seconds)
  ).toISOString();
}

export function normalizeTaskBlueprints(raw: unknown): TaskBlueprintItem[] {
  const parsed = z.array(taskBlueprintItemSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
export type CreateEngagementInput = z.infer<typeof createEngagementSchema>;
export type UpdateEngagementInput = z.infer<typeof updateEngagementSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type DocumentUploadMetaInput = z.infer<typeof documentUploadMetaSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
export type CreateDocumentRequestInput = z.infer<typeof createDocumentRequestSchema>;
export type UpdateDocumentRequestInput = z.infer<typeof updateDocumentRequestSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

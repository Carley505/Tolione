import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditEntry } from "@/lib/portal/audit";
import { emitPortalNotification } from "@/lib/portal/notifications";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";
import {
  buildStorageObjectPath,
  CLIENT_DOCUMENTS_BUCKET,
  computeSha256Hex,
  MAX_DOCUMENT_BYTES,
  resolveInitialDocumentScanStatus,
  SIGNED_DOWNLOAD_EXPIRY_SECONDS,
  validateUploadFile,
} from "@/lib/portal/phase4-storage";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import {
  documentUploadMetaSchema,
  normalizeFolderPath,
  type CreateDocumentRequestInput,
  type DocumentVisibility,
  type UpdateDocumentInput,
  type UpdateDocumentRequestInput,
} from "@/lib/validations/portal-phase4";

export async function parseMultipartDocumentRequest(params: {
  request: Request;
  requireOrganisationId: boolean;
  defaultTitle?: string;
}) {
  let formData: FormData;
  try {
    formData = await params.request.formData();
  } catch {
    throw new PortalActionError("Expected multipart form data for file upload.", 400);
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    throw new PortalActionError("Select a file to upload.", 400);
  }
  if (fileEntry.size <= 0) {
    throw new PortalActionError("Uploaded file is empty.", 400);
  }
  if (fileEntry.size > MAX_DOCUMENT_BYTES) {
    throw new PortalActionError("File exceeds the 25 MiB upload size limit.", 400);
  }

  const rawOrgId = String(formData.get("organisationId") ?? "").trim();
  const rawTitle = String(
    formData.get("title") ?? params.defaultTitle ?? fileEntry.name
  ).trim();
  const rawFolder = String(formData.get("folderPath") ?? "/").trim();
  const rawVisibility = String(formData.get("visibility") ?? "").trim();
  const rawNotes = String(formData.get("versionNotes") ?? "").trim();
  const rawRequestId = String(formData.get("documentRequestId") ?? "").trim();

  if (params.requireOrganisationId) {
    const parsedMeta = documentUploadMetaSchema.safeParse({
      organisationId: rawOrgId,
      folderPath: rawFolder || "/",
      title: rawTitle,
      visibility: rawVisibility || "staff_and_assigned",
      versionNotes: rawNotes,
      documentRequestId: rawRequestId || undefined,
    });
    if (!parsedMeta.success) {
      throw new PortalActionError(
        parsedMeta.error.issues[0]?.message ?? "Invalid upload metadata.",
        400
      );
    }

    const fileBuffer = Buffer.from(await fileEntry.arrayBuffer());
    return {
      meta: parsedMeta.data,
      fileName: fileEntry.name,
      mimeType: fileEntry.type || "application/octet-stream",
      fileBuffer,
    };
  }

  const fileBuffer = Buffer.from(await fileEntry.arrayBuffer());
  return {
    meta: {
      organisationId: rawOrgId,
      folderPath: rawFolder,
      title: rawTitle,
      visibility: (rawVisibility || "staff_and_assigned") as DocumentVisibility,
      versionNotes: rawNotes,
      documentRequestId: rawRequestId || undefined,
    },
    fileName: fileEntry.name,
    mimeType: fileEntry.type || "application/octet-stream",
    fileBuffer,
  };
}

function assertVisibilityPermission(
  role: PortalActor["role"],
  visibility: DocumentVisibility
) {
  if (role === "contractor") {
    throw new PortalActionError(
      "Contractors cannot upload files to the document vault.",
      403
    );
  }
  if (role === "staff" && visibility === "admin_only") {
    throw new PortalActionError(
      "Only administrators can assign admin-only visibility.",
      403
    );
  }
  if (role === "client" && visibility !== "client_shared") {
    throw new PortalActionError(
      "Client uploads are always shared with the organisation team.",
      403
    );
  }
}

export async function uploadDocumentToVault(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  organisationId: string;
  folderPath: string;
  title: string;
  visibility: DocumentVisibility;
  versionNotes: string;
  documentRequestId?: string;
  existingDocumentId?: string;
  fileName: string;
  mimeType: string;
  fileBuffer: Buffer;
  origin: string;
  ipAddress: string | null;
}) {
  const {
    supabase,
    actor,
    organisationId,
    folderPath,
    title,
    visibility,
    versionNotes,
    documentRequestId,
    existingDocumentId,
    fileName,
    mimeType,
    fileBuffer,
    origin,
    ipAddress,
  } = params;

  const effectiveVisibility: DocumentVisibility =
    actor.role === "client" ? "client_shared" : visibility;
  assertVisibilityPermission(actor.role, effectiveVisibility);

  const fileCheck = validateUploadFile({
    fileName,
    mimeType,
    byteSize: fileBuffer.byteLength,
    fileBuffer,
  });
  if (!fileCheck.ok) {
    throw new PortalActionError(fileCheck.error, 400);
  }

  let targetOrgId = organisationId;
  let targetGroupId: string = randomUUID();
  let nextVersion = 1;
  let targetFolder = normalizeFolderPath(folderPath);
  let targetTitle = title.trim();
  let targetVisibility = effectiveVisibility;

  if (existingDocumentId) {
    const { data: existingDoc, error: existingErr } = await supabase
      .from("documents")
      .select("id, organisation_id, document_group_id, folder_path, title, visibility")
      .eq("id", existingDocumentId)
      .is("deleted_at", null)
      .maybeSingle();

    if (existingErr) {
      throw new PortalActionError(`Failed inspecting existing document: ${existingErr.message}`, 400);
    }
    if (!existingDoc) {
      throw new PortalActionError("Target document not found or access denied.", 404);
    }

    targetOrgId = String(existingDoc.organisation_id);
    targetGroupId = String(existingDoc.document_group_id);
    targetFolder = normalizeFolderPath(folderPath || String(existingDoc.folder_path));
    targetTitle = title.trim() || String(existingDoc.title);
    targetVisibility =
      actor.role === "client"
        ? "client_shared"
        : (existingDoc.visibility as DocumentVisibility);
    assertVisibilityPermission(actor.role, targetVisibility);

    const { data: latestRow } = await supabase
      .from("documents")
      .select("version")
      .eq("organisation_id", targetOrgId)
      .eq("document_group_id", targetGroupId)
      .is("deleted_at", null)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    nextVersion = (typeof latestRow?.version === "number" ? latestRow.version : 1) + 1;
  }

  const storagePath = buildStorageObjectPath({
    organisationId: targetOrgId,
    documentGroupId: targetGroupId,
    version: nextVersion,
    safeFileName: fileCheck.safeName,
  });

  const sha256 = computeSha256Hex(fileBuffer);

  // Storage upload uses caller's RLS-enforced client directly (bucket policy enforces role + org).
  const { error: uploadErr } = await supabase.storage
    .from(CLIENT_DOCUMENTS_BUCKET)
    .upload(storagePath, fileBuffer, {
      contentType: fileCheck.normalizedMime,
      upsert: false,
    });

  if (uploadErr) {
    throw new PortalActionError(
      `Failed uploading file to private storage: ${uploadErr.message}`,
      403
    );
  }

  const { data: docRow, error: insertErr } = await supabase
    .from("documents")
    .insert({
      organisation_id: targetOrgId,
      document_group_id: targetGroupId,
      folder_path: targetFolder,
      title: targetTitle,
      storage_path: storagePath,
      mime_type: fileCheck.normalizedMime,
      byte_size: fileBuffer.byteLength,
      version: nextVersion,
      version_notes: versionNotes.trim(),
      checksum_sha256: sha256,
      scan_status: resolveInitialDocumentScanStatus(),
      visibility: targetVisibility,
      uploaded_by: actor.id,
    })
    .select(
      "id, organisation_id, document_group_id, folder_path, title, storage_path, mime_type, byte_size, version, version_notes, checksum_sha256, scan_status, visibility, uploaded_by, created_at"
    )
    .single();

  if (insertErr || !docRow) {
    // Compensating cleanup so failed metadata inserts never orphan blobs in storage
    const serviceClient = getSupabaseServiceClient();
    await serviceClient.storage.from(CLIENT_DOCUMENTS_BUCKET).remove([storagePath]);
    throw new PortalActionError(
      `Failed saving document metadata: ${insertErr?.message ?? "Access denied"}`,
      insertErr?.code === "42501" ? 403 : 400
    );
  }

  if (documentRequestId) {
    const { data: reqRow } = await supabase
      .from("document_requests")
      .select("id, requested_by")
      .eq("id", documentRequestId)
      .eq("organisation_id", targetOrgId)
      .is("deleted_at", null)
      .maybeSingle();

    if (reqRow) {
      await supabase
        .from("document_requests")
        .update({
          status: "submitted",
          fulfilled_document_id: docRow.id,
        })
        .eq("id", documentRequestId);

      if (reqRow.requested_by && reqRow.requested_by !== actor.id) {
        await emitPortalNotification({
          recipientId: String(reqRow.requested_by),
          type: "document_request_fulfilled",
          title: "A requested client document has been uploaded for review.",
          targetPath: "/portal/documents?tab=requests",
          origin,
          sendEmail: true,
        });
      }
    }
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: existingDocumentId ? "document_version_uploaded" : "document_uploaded",
    entityType: "document",
    entityId: docRow.id,
    metadata: {
      organisationId: targetOrgId,
      documentGroupId: targetGroupId,
      version: nextVersion,
      visibility: targetVisibility,
      byteSize: fileBuffer.byteLength,
      checksumSha256: sha256,
    },
    ipAddress,
  });

  return docRow;
}

export async function updateDocumentMetadata(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  documentId: string;
  input: UpdateDocumentInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, documentId, input, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError(
      "Only administrators or assigned staff can update document settings.",
      403
    );
  }

  if (actor.role === "staff" && input.visibility === "admin_only") {
    throw new PortalActionError(
      "Only administrators can restrict documents to admin-only visibility.",
      403
    );
  }
  if (actor.role === "staff" && input.scanStatus !== undefined) {
    throw new PortalActionError(
      "Only administrators can change document security quarantine status.",
      403
    );
  }

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.folderPath !== undefined) updates.folder_path = normalizeFolderPath(input.folderPath);
  if (input.visibility !== undefined) updates.visibility = input.visibility;
  if (input.scanStatus !== undefined) updates.scan_status = input.scanStatus;
  if (input.softDelete) updates.deleted_at = new Date().toISOString();

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No document updates supplied.", 400);
  }

  const { data, error } = await supabase
    .from("documents")
    .update(updates)
    .eq("id", documentId)
    .is("deleted_at", null)
    .select("id, organisation_id, folder_path, title, visibility, scan_status, updated_at")
    .maybeSingle();

  if (error) {
    throw new PortalActionError(`Failed updating document: ${error.message}`, 400);
  }
  if (!data) {
    throw new PortalActionError("Document not found or access denied.", 404);
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete ? "document_deleted" : "document_updated",
    entityType: "document",
    entityId: documentId,
    metadata: { updatedKeys: Object.keys(updates) },
    ipAddress,
  });

  return data;
}

export async function generateSignedDocumentDownloadUrl(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  documentId: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, documentId, ipAddress } = params;

  const { data: doc, error } = await supabase
    .from("documents")
    .select("id, organisation_id, title, storage_path, scan_status, version")
    .eq("id", documentId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new PortalActionError(`Failed loading document: ${error.message}`, 400);
  }
  if (!doc) {
    throw new PortalActionError("Document not found or access denied.", 404);
  }
  if (doc.scan_status === "blocked") {
    throw new PortalActionError(
      "This file has been quarantined by an administrator and cannot be downloaded.",
      403
    );
  }

  const { data: signed, error: signErr } = await supabase.storage
    .from(CLIENT_DOCUMENTS_BUCKET)
    .createSignedUrl(String(doc.storage_path), SIGNED_DOWNLOAD_EXPIRY_SECONDS, {
      download: true,
    });

  if (signErr || !signed?.signedUrl) {
    throw new PortalActionError(
      `Failed creating secure download link: ${signErr?.message ?? "Access denied"}`,
      403
    );
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "document_downloaded",
    entityType: "document",
    entityId: documentId,
    metadata: {
      organisationId: doc.organisation_id,
      version: doc.version,
      expiresInSeconds: SIGNED_DOWNLOAD_EXPIRY_SECONDS,
    },
    ipAddress,
  });

  return {
    signedUrl: signed.signedUrl,
    expiresInSeconds: SIGNED_DOWNLOAD_EXPIRY_SECONDS,
    title: String(doc.title),
  };
}

export async function createDocumentRequestRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreateDocumentRequestInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, origin, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError(
      "Only administrators or assigned staff can create document requests.",
      403
    );
  }

  let parsedDue: string | null = null;
  if (input.dueAt) {
    const d = new Date(input.dueAt);
    if (Number.isNaN(d.getTime())) {
      throw new PortalActionError("Enter a valid due date.", 400);
    }
    parsedDue = d.toISOString();
  }

  const { data: requestRow, error } = await supabase
    .from("document_requests")
    .insert({
      organisation_id: input.organisationId,
      title: input.title,
      instructions: input.instructions,
      requested_by: actor.id,
      assigned_to: input.assignedTo ?? null,
      due_at: parsedDue,
      status: "open",
    })
    .select(
      "id, organisation_id, title, instructions, requested_by, assigned_to, due_at, status, created_at"
    )
    .single();

  if (error || !requestRow) {
    throw new PortalActionError(
      `Failed creating document request: ${error?.message ?? "Access denied"}`,
      error?.code === "42501" ? 403 : 400
    );
  }

  // Notify active client members for the target organisation (link-only)
  const serviceClient = getSupabaseServiceClient();
  const { data: members } = await serviceClient
    .from("memberships")
    .select("profile_id")
    .eq("organisation_id", input.organisationId)
    .eq("is_active", true)
    .is("deleted_at", null);

  for (const m of members ?? []) {
    await emitPortalNotification({
      recipientId: String(m.profile_id),
      type: "document_requested",
      title: "A new document request has been opened for your organisation.",
      targetPath: "/portal/documents?tab=requests",
      origin,
      sendEmail: true,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "document_request_created",
    entityType: "document_request",
    entityId: requestRow.id,
    metadata: { organisationId: input.organisationId },
    ipAddress,
  });

  return requestRow;
}

export async function updateDocumentRequestRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  requestId: string;
  input: UpdateDocumentRequestInput;
  ipAddress: string | null;
}) {
  const { supabase, actor, requestId, input, ipAddress } = params;

  const isClient = actor.role === "client";
  const isAdminOrStaff = actor.role === "admin" || actor.role === "staff";
  if (!isClient && !isAdminOrStaff) {
    throw new PortalActionError("You do not have permission to update document requests.", 403);
  }

  if (isClient) {
    if (
      input.title !== undefined ||
      input.instructions !== undefined ||
      input.dueAt !== undefined ||
      input.softDelete === true ||
      (input.status !== undefined && input.status !== "submitted")
    ) {
      throw new PortalActionError(
        "Clients can only mark requests as submitted when attaching a document.",
        403
      );
    }
  }

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.instructions !== undefined) updates.instructions = input.instructions;
  if (input.dueAt !== undefined) {
    if (!input.dueAt) {
      updates.due_at = null;
    } else {
      const d = new Date(input.dueAt);
      if (Number.isNaN(d.getTime())) {
        throw new PortalActionError("Enter a valid due date.", 400);
      }
      updates.due_at = d.toISOString();
    }
  }
  if (input.status !== undefined) updates.status = input.status;
  if (input.fulfilledDocumentId !== undefined) {
    updates.fulfilled_document_id = input.fulfilledDocumentId;
  }
  if (input.softDelete) updates.deleted_at = new Date().toISOString();

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No request updates supplied.", 400);
  }

  const { data, error } = await supabase
    .from("document_requests")
    .update(updates)
    .eq("id", requestId)
    .is("deleted_at", null)
    .select(
      "id, organisation_id, title, instructions, due_at, status, fulfilled_document_id, updated_at"
    )
    .maybeSingle();

  if (error) {
    throw new PortalActionError(`Failed updating document request: ${error.message}`, 400);
  }
  if (!data) {
    throw new PortalActionError("Document request not found or access denied.", 404);
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete
      ? "document_request_deleted"
      : `document_request_${data.status}`,
    entityType: "document_request",
    entityId: requestId,
    metadata: { updatedKeys: Object.keys(updates) },
    ipAddress,
  });

  return data;
}

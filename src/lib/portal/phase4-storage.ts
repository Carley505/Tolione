import { createHash, randomUUID } from "node:crypto";

export const CLIENT_DOCUMENTS_BUCKET = "client-documents";
export const MAX_DOCUMENT_BYTES = 26_214_400; // 25 MiB matching storage bucket policy
export const SIGNED_DOWNLOAD_EXPIRY_SECONDS = 60;

export const ALLOWED_MIME_EXTENSIONS: Record<string, readonly string[]> = {
  "application/pdf": [".pdf"],
  "text/csv": [".csv"],
  "text/plain": [".txt", ".csv"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
};

export const ALLOWED_DOCUMENT_ACCEPT =
  ".pdf,.csv,.txt,.png,.jpg,.jpeg,.webp,.docx,.xlsx";

export function sanitizeUploadFilename(rawName: string): string {
  const basename = rawName.split(/[/\\]/).pop() ?? "document";
  const cleaned = basename
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9._-]/g, "");
  return cleaned.length > 0 ? cleaned.slice(0, 120) : "document";
}

export function validateUploadFile(params: {
  fileName: string;
  mimeType: string;
  byteSize: number;
}): { ok: true; normalizedMime: string; safeName: string } | { ok: false; error: string } {
  const { fileName, mimeType, byteSize } = params;

  if (!fileName || fileName.includes("\0") || fileName.includes("..")) {
    return { ok: false, error: "Invalid filename." };
  }
  if (!Number.isFinite(byteSize) || byteSize <= 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }
  if (byteSize > MAX_DOCUMENT_BYTES) {
    return { ok: false, error: "File exceeds the 25 MiB upload size limit." };
  }

  const normalizedMime = mimeType.trim().toLowerCase();
  const allowedExtensions = ALLOWED_MIME_EXTENSIONS[normalizedMime];
  if (!allowedExtensions) {
    return {
      ok: false,
      error:
        "Unsupported file type. Allowed formats: PDF, CSV, TXT, PNG, JPG, WEBP, DOCX, XLSX.",
    };
  }

  const lowerName = fileName.trim().toLowerCase();
  const extMatch = allowedExtensions.some((ext) => lowerName.endsWith(ext));
  if (!extMatch) {
    return {
      ok: false,
      error: "File extension does not match the declared file content type.",
    };
  }

  return {
    ok: true,
    normalizedMime,
    safeName: sanitizeUploadFilename(fileName),
  };
}

/**
 * Matches private storage RLS requirement: "<organisation_uuid>/<group>/<versioned_file>".
 */
export function buildStorageObjectPath(params: {
  organisationId: string;
  documentGroupId: string;
  version: number;
  safeFileName: string;
}): string {
  const shortSuffix = randomUUID().slice(0, 8);
  return `${params.organisationId}/${params.documentGroupId}/v${params.version}-${shortSuffix}-${params.safeFileName}`;
}

export function computeSha256Hex(data: Buffer | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

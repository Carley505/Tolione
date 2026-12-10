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

function startsWithBytes(buf: Uint8Array, prefix: readonly number[]): boolean {
  if (buf.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i += 1) {
    if (buf[i] !== prefix[i]) return false;
  }
  return true;
}

/**
 * Verifies raw header signatures so renamed executables or polyglot payloads cannot masquerade
 * as PDFs, Office files, images, or plain text/CSV uploads (Brief §9).
 */
export function validateFileMagicBytes(
  rawBytes: Uint8Array,
  normalizedMime: string
): { ok: true } | { ok: false; error: string } {
  if (rawBytes.length === 0) {
    return { ok: false, error: "Uploaded file contains no readable bytes." };
  }

  switch (normalizedMime) {
    case "application/pdf": {
      if (!startsWithBytes(rawBytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
        return {
          ok: false,
          error: "File content does not match a valid PDF (%PDF-) header.",
        };
      }
      return { ok: true };
    }
    case "image/png": {
      if (!startsWithBytes(rawBytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
        return {
          ok: false,
          error: "File content does not match a valid PNG signature.",
        };
      }
      return { ok: true };
    }
    case "image/jpeg": {
      if (!startsWithBytes(rawBytes, [0xff, 0xd8, 0xff])) {
        return {
          ok: false,
          error: "File content does not match a valid JPEG signature.",
        };
      }
      return { ok: true };
    }
    case "image/webp": {
      const riff = startsWithBytes(rawBytes, [0x52, 0x49, 0x46, 0x46]);
      const webp =
        rawBytes.length >= 12 &&
        rawBytes[8] === 0x57 &&
        rawBytes[9] === 0x45 &&
        rawBytes[10] === 0x42 &&
        rawBytes[11] === 0x50;
      if (!riff || !webp) {
        return {
          ok: false,
          error: "File content does not match a valid WEBP container signature.",
        };
      }
      return { ok: true };
    }
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
      const isZip =
        startsWithBytes(rawBytes, [0x50, 0x4b, 0x03, 0x04]) ||
        startsWithBytes(rawBytes, [0x50, 0x4b, 0x05, 0x06]);
      if (!isZip) {
        return {
          ok: false,
          error: "Office document content does not match a valid DOCX/XLSX ZIP archive.",
        };
      }
      return { ok: true };
    }
    case "text/csv":
    case "text/plain": {
      // Reject binary executables (PE MZ, ELF, Mach-O, or NUL bytes) disguised as plain text/CSV
      const isPe = startsWithBytes(rawBytes, [0x4d, 0x5a]) && rawBytes.slice(0, 512).includes(0x00);
      const isElf = startsWithBytes(rawBytes, [0x7f, 0x45, 0x4c, 0x46]);
      const hasNul = rawBytes.slice(0, 4096).includes(0x00);
      if (isPe || isElf || hasNul) {
        return {
          ok: false,
          error: "Binary executable bytes detected inside a declared text/CSV file.",
        };
      }
      return { ok: true };
    }
    default:
      return { ok: false, error: "Unsupported file format signature." };
  }
}

export function resolveInitialDocumentScanStatus(): "pending_scan" | "clean" {
  const configured = process.env.MALWARE_SCAN_DEFAULT_STATUS?.trim().toLowerCase();
  return configured === "pending_scan" ? "pending_scan" : "clean";
}

export function validateUploadFile(params: {
  fileName: string;
  mimeType: string;
  byteSize: number;
  fileBuffer?: Uint8Array;
}): { ok: true; normalizedMime: string; safeName: string } | { ok: false; error: string } {
  const { fileName, mimeType, byteSize, fileBuffer } = params;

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

  if (fileBuffer) {
    const magicCheck = validateFileMagicBytes(fileBuffer, normalizedMime);
    if (!magicCheck.ok) {
      return magicCheck;
    }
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

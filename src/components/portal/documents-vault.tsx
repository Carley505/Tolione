"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FilePlus2,
  FolderOpen,
  History,
  ShieldAlert,
  Trash2,
  Upload,
} from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { PortalRole } from "@/lib/auth/session-rules";
import { formatDateInTimezone } from "@/lib/formatters";
import type {
  PortalDocumentRequestRow,
  PortalDocumentRow,
} from "@/lib/portal/phase4-queries";
import { ALLOWED_DOCUMENT_ACCEPT } from "@/lib/portal/phase4-storage";
import {
  DOCUMENT_REQUEST_STATUSES,
  DOCUMENT_VISIBILITIES,
  type DocumentRequestStatus,
  type DocumentVisibility,
} from "@/lib/validations/portal-phase4";

interface DocumentsVaultProps {
  role: PortalRole;
  viewerTimezone: string;
  organisations: Array<{ id: string; name: string }>;
  documents: PortalDocumentRow[];
  requests: PortalDocumentRequestRow[];
  initialTab?: "vault" | "requests";
}

const VISIBILITY_LABELS: Record<DocumentVisibility, string> = {
  admin_only: "Admin Only",
  staff_and_assigned: "Staff & Assigned",
  client_shared: "Client Shared",
};

const REQ_STATUS_STYLES: Record<DocumentRequestStatus, string> = {
  open: "border-amber-300 bg-amber-50 text-amber-950",
  submitted: "border-blue/30 bg-blue/10 text-blue-strong",
  approved: "border-emerald-300 bg-emerald-50 text-emerald-900",
  closed: "border-slate-300 bg-slate-100 text-slate-800",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentsVault({
  role,
  viewerTimezone,
  organisations,
  documents,
  requests,
  initialTab = "vault",
}: DocumentsVaultProps) {
  const router = useRouter();
  const canManage = role === "admin" || role === "staff";
  const canUpload = role === "admin" || role === "staff" || role === "client";

  const [activeTab, setActiveTab] = React.useState<"vault" | "requests">(initialTab);
  const [orgFilter, setOrgFilter] = React.useState("all");
  const [folderFilter, setFolderFilter] = React.useState("all");
  const [expandedGroups, setExpandedGroups] = React.useState<Record<string, boolean>>({});

  // Upload document state
  const [showUploadForm, setShowUploadForm] = React.useState(false);
  const [uploadOrgId, setUploadOrgId] = React.useState(organisations[0]?.id ?? "");
  const [uploadTitle, setUploadTitle] = React.useState("");
  const [uploadFolder, setUploadFolder] = React.useState("/");
  const [uploadVisibility, setUploadVisibility] = React.useState<DocumentVisibility>(
    role === "client" ? "client_shared" : "staff_and_assigned"
  );
  const [uploadNotes, setUploadNotes] = React.useState("");
  const [uploadFile, setUploadFile] = React.useState<File | null>(null);
  const [versionTargetDoc, setVersionTargetDoc] = React.useState<PortalDocumentRow | null>(
    null
  );
  const [fulfillRequestTarget, setFulfillRequestTarget] =
    React.useState<PortalDocumentRequestRow | null>(null);

  // Document request creation state
  const [showRequestForm, setShowRequestForm] = React.useState(false);
  const [reqOrgId, setReqOrgId] = React.useState(organisations[0]?.id ?? "");
  const [reqTitle, setReqTitle] = React.useState("");
  const [reqInstructions, setReqInstructions] = React.useState("");
  const [reqDueDate, setReqDueDate] = React.useState("");

  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const visibleFolders = React.useMemo(() => {
    const folders = new Set<string>(["/"]);
    for (const d of documents) {
      if (orgFilter === "all" || d.organisation_id === orgFilter) {
        folders.add(d.folder_path || "/");
      }
    }
    return Array.from(folders).sort();
  }, [documents, orgFilter]);

  const groupedDocuments = React.useMemo(() => {
    const filtered = documents.filter((d) => {
      if (orgFilter !== "all" && d.organisation_id !== orgFilter) return false;
      if (folderFilter !== "all" && (d.folder_path || "/") !== folderFilter) return false;
      return true;
    });

    const groups = new Map<string, PortalDocumentRow[]>();
    for (const d of filtered) {
      const list = groups.get(d.document_group_id) ?? [];
      list.push(d);
      groups.set(d.document_group_id, list);
    }

    return Array.from(groups.values()).map((versions) => {
      const sorted = [...versions].sort((a, b) => b.version - a.version);
      return {
        groupId: sorted[0]!.document_group_id,
        latest: sorted[0]!,
        versions: sorted,
      };
    });
  }, [documents, orgFilter, folderFilter]);

  const filteredRequests = requests.filter((r) =>
    orgFilter === "all" ? true : r.organisation_id === orgFilter
  );

  function openFreshUpload() {
    setVersionTargetDoc(null);
    setFulfillRequestTarget(null);
    if (!uploadOrgId && organisations[0]) setUploadOrgId(organisations[0].id);
    setUploadTitle("");
    setUploadFolder("/");
    setUploadVisibility(role === "client" ? "client_shared" : "staff_and_assigned");
    setUploadNotes("");
    setUploadFile(null);
    setErrorMessage(null);
    setShowUploadForm(true);
  }

  function startNewVersionUpload(doc: PortalDocumentRow) {
    setVersionTargetDoc(doc);
    setFulfillRequestTarget(null);
    setUploadOrgId(doc.organisation_id);
    setUploadTitle(doc.title);
    setUploadFolder(doc.folder_path);
    setUploadVisibility(doc.visibility);
    setUploadNotes("");
    setUploadFile(null);
    setErrorMessage(null);
    setShowUploadForm(true);
  }

  function startFulfillRequest(req: PortalDocumentRequestRow) {
    setFulfillRequestTarget(req);
    setVersionTargetDoc(null);
    setUploadOrgId(req.organisation_id);
    setUploadTitle(req.title);
    setUploadFolder("/Client-Submissions");
    setUploadVisibility("client_shared");
    setUploadNotes(`Submitted for request: ${req.title}`);
    setUploadFile(null);
    setErrorMessage(null);
    setShowUploadForm(true);
  }

  async function handleUploadSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!uploadFile) {
      setErrorMessage("Choose a file to upload.");
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("organisationId", uploadOrgId);
      formData.append("title", uploadTitle.trim());
      formData.append("folderPath", uploadFolder.trim() || "/");
      formData.append("visibility", uploadVisibility);
      formData.append("versionNotes", uploadNotes.trim());
      if (fulfillRequestTarget) {
        formData.append("documentRequestId", fulfillRequestTarget.id);
      }

      const endpoint = versionTargetDoc
        ? `/api/portal/documents/${versionTargetDoc.id}/versions`
        : "/api/portal/documents";

      const response = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        error?: string;
        document?: { title: string; version: number };
      };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Upload failed.");
        return;
      }

      setStatusMessage(
        fulfillRequestTarget
          ? `Uploaded "${payload.document?.title ?? uploadTitle}" and submitted request.`
          : versionTargetDoc
            ? `Uploaded version v${payload.document?.version ?? "?"} of "${uploadTitle}".`
            : `Uploaded "${payload.document?.title ?? uploadTitle}" to private storage.`
      );
      setShowUploadForm(false);
      setVersionTargetDoc(null);
      setFulfillRequestTarget(null);
      setUploadFile(null);
      router.refresh();
    } catch {
      setErrorMessage("Network error while uploading file.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignedDownload(docId: string) {
    setBusyId(docId);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/portal/documents/${docId}/download`);
      const payload = (await response.json()) as {
        error?: string;
        signedUrl?: string;
      };
      if (!response.ok || !payload.signedUrl) {
        setErrorMessage(payload.error ?? "Unable to generate secure download link.");
        return;
      }
      window.open(payload.signedUrl, "_blank", "noopener,noreferrer");
      router.refresh();
    } catch {
      setErrorMessage("Network error requesting signed download link.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuarantineToggle(doc: PortalDocumentRow) {
    setBusyId(doc.id);
    setErrorMessage(null);
    setStatusMessage(null);
    const nextScan = doc.scan_status === "blocked" ? "clean" : "blocked";
    try {
      const response = await fetch(`/api/portal/documents/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scanStatus: nextScan }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed updating quarantine flag.");
        return;
      }
      setStatusMessage(
        nextScan === "blocked"
          ? `Quarantined "${doc.title}" (downloads disabled).`
          : `Cleared quarantine flag on "${doc.title}".`
      );
      router.refresh();
    } catch {
      setErrorMessage("Network error updating document.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleArchiveDoc(doc: PortalDocumentRow) {
    setBusyId(doc.id);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/documents/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ softDelete: true }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed archiving document.");
        return;
      }
      setStatusMessage(`Archived "${doc.title}" (v${doc.version}).`);
      router.refresh();
    } catch {
      setErrorMessage("Network error archiving document.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateRequest(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/portal/document-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisationId: reqOrgId,
          title: reqTitle.trim(),
          instructions: reqInstructions.trim(),
          dueAt: reqDueDate ? `${reqDueDate}T17:00:00.000Z` : null,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed creating document request.");
        return;
      }

      setStatusMessage(`Document request "${reqTitle.trim()}" sent to client organisation.`);
      setReqTitle("");
      setReqInstructions("");
      setReqDueDate("");
      setShowRequestForm(false);
      setActiveTab("requests");
      router.refresh();
    } catch {
      setErrorMessage("Network error creating document request.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestStatusChange(
    requestId: string,
    nextStatus: DocumentRequestStatus
  ) {
    setBusyId(requestId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/document-requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed updating request status.");
        return;
      }
      setStatusMessage(`Document request marked as ${nextStatus}.`);
      router.refresh();
    } catch {
      setErrorMessage("Network error updating request.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Document Vault &amp; Requests
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            Private encrypted object storage (25 MiB max) with role visibility, version history,
            and audited 60-second signed downloads.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canManage && (
            <Button
              type="button"
              variant="secondary"
              disabled={organisations.length === 0}
              onClick={() => {
                if (!reqOrgId && organisations[0]) setReqOrgId(organisations[0].id);
                setShowRequestForm((p) => !p);
              }}
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Request Document
            </Button>
          )}
          {canUpload && (
            <Button
              type="button"
              disabled={organisations.length === 0}
              onClick={openFreshUpload}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload File
            </Button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {canManage && showRequestForm && (
        <Card className="border-blue/30 bg-white">
          <CardHeader>
            <CardTitle>Request Document from Client</CardTitle>
            <CardDescription>
              Sends an in-app task reminder and link-only alert to active client portal members.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRequest} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField id="req-org" label="Client organisation" required>
                  <Select
                    id="req-org"
                    value={reqOrgId}
                    onChange={(e) => setReqOrgId(e.target.value)}
                    required
                  >
                    {organisations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="req-title" label="Requested document" required>
                  <Input
                    id="req-title"
                    value={reqTitle}
                    onChange={(e) => setReqTitle(e.target.value)}
                    placeholder="June Bank Statements (PDF)"
                    required
                  />
                </FormField>
                <FormField id="req-due" label="Due date">
                  <Input
                    id="req-due"
                    type="date"
                    value={reqDueDate}
                    onChange={(e) => setReqDueDate(e.target.value)}
                  />
                </FormField>
              </div>
              <FormField id="req-instructions" label="Instructions">
                <Textarea
                  id="req-instructions"
                  rows={2}
                  value={reqInstructions}
                  onChange={(e) => setReqInstructions(e.target.value)}
                  placeholder="Include all operating and reserve account statements."
                />
              </FormField>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Sending..." : "Send Document Request"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowRequestForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {canUpload && showUploadForm && (
        <Card className="border-blue/35 bg-white shadow-[0_12px_30px_-14px_rgba(0,27,77,0.18)]">
          <CardHeader>
            <CardTitle>
              {fulfillRequestTarget
                ? `Fulfill Request: ${fulfillRequestTarget.title}`
                : versionTargetDoc
                  ? `Upload New Version (v${versionTargetDoc.version + 1}): ${versionTargetDoc.title}`
                  : "Upload File to Private Storage"}
            </CardTitle>
            <CardDescription>
              Allowed: PDF, CSV, TXT, PNG, JPG, WEBP, DOCX, XLSX (up to 25 MiB). Verified with
              SHA-256 checksum on upload.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField id="upload-org" label="Client organisation" required>
                  <Select
                    id="upload-org"
                    value={uploadOrgId}
                    disabled={Boolean(versionTargetDoc || fulfillRequestTarget)}
                    onChange={(e) => setUploadOrgId(e.target.value)}
                    required
                  >
                    {organisations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="upload-title" label="Document title" required>
                  <Input
                    id="upload-title"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="upload-folder" label="Folder path">
                  <Input
                    id="upload-folder"
                    value={uploadFolder}
                    onChange={(e) => setUploadFolder(e.target.value)}
                    placeholder="/Grants/2026"
                  />
                </FormField>
                {canManage ? (
                  <FormField id="upload-visibility" label="Access visibility">
                    <Select
                      id="upload-visibility"
                      value={uploadVisibility}
                      disabled={Boolean(versionTargetDoc)}
                      onChange={(e) =>
                        setUploadVisibility(e.target.value as DocumentVisibility)
                      }
                    >
                      {DOCUMENT_VISIBILITIES.filter(
                        (v) => role === "admin" || v !== "admin_only"
                      ).map((v) => (
                        <option key={v} value={v}>
                          {VISIBILITY_LABELS[v]}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                ) : (
                  <div className="flex items-end pb-2 text-xs text-muted-ink">
                    Visibility: <strong className="ml-1 text-navy">Client Shared</strong>
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="upload-file" label="Select file" required>
                  <Input
                    id="upload-file"
                    type="file"
                    accept={ALLOWED_DOCUMENT_ACCEPT}
                    onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                    required
                  />
                </FormField>
                <FormField id="upload-notes" label="Version notes">
                  <Input
                    id="upload-notes"
                    value={uploadNotes}
                    onChange={(e) => setUploadNotes(e.target.value)}
                    placeholder="Signed board resolution / revised schedule"
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Uploading..." : "Upload Encrypted File"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setShowUploadForm(false);
                    setVersionTargetDoc(null);
                    setFulfillRequestTarget(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-border-soft bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Document module tabs">
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === "vault"}
            variant={activeTab === "vault" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("vault")}
          >
            Document Vault ({groupedDocuments.length})
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === "requests"}
            variant={activeTab === "requests" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("requests")}
          >
            Document Requests ({filteredRequests.length})
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {organisations.length > 1 && (
            <div>
              <label htmlFor="vault-filter-org" className="sr-only">
                Filter documents by organisation
              </label>
              <Select
                id="vault-filter-org"
                value={orgFilter}
                onChange={(e) => setOrgFilter(e.target.value)}
                className="w-48"
              >
                <option value="all">All organisations</option>
                {organisations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          {activeTab === "vault" && (
            <div>
              <label htmlFor="vault-filter-folder" className="sr-only">
                Filter by folder
              </label>
              <Select
                id="vault-filter-folder"
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
                className="w-44"
              >
                <option value="all">All folders</option>
                {visibleFolders.map((folder) => (
                  <option key={folder} value={folder}>
                    Folder: {folder}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </div>

      {activeTab === "vault" && (
        <section aria-label="Stored client documents" className="space-y-3">
          {groupedDocuments.length === 0 ? (
            <Card className="border-border-soft bg-white">
              <CardContent className="py-10 text-center text-sm text-muted-ink">
                No documents accessible under the selected filters.
              </CardContent>
            </Card>
          ) : (
            groupedDocuments.map(({ groupId, latest, versions }) => {
              const isExpanded = Boolean(expandedGroups[groupId]);
              const isBlocked = latest.scan_status === "blocked";
              return (
                <Card key={groupId} className="border-border-soft bg-white">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <FolderOpen
                            className="h-4 w-4 shrink-0 text-blue-strong"
                            aria-hidden="true"
                          />
                          <h2 className="font-heading text-base font-bold text-navy">
                            {latest.title}
                          </h2>
                          <Badge variant="blue">v{latest.version}</Badge>
                          <Badge variant="mist">{VISIBILITY_LABELS[latest.visibility]}</Badge>
                          {isBlocked && (
                            <Badge className="border-rose-300 bg-rose-50 text-rose-900">
                              <ShieldAlert className="mr-1 h-3 w-3" aria-hidden="true" />
                              Quarantined
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-ink">
                          {latest.organisation_name} • {latest.folder_path} •{" "}
                          {formatFileSize(latest.byte_size)} • Updated{" "}
                          {formatDateInTimezone(latest.created_at, viewerTimezone, true)}
                          {latest.uploaded_by_name ? ` by ${latest.uploaded_by_name}` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={busyId === latest.id || isBlocked}
                          onClick={() => void handleSignedDownload(latest.id)}
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                          Download
                        </Button>

                        {canUpload && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => startNewVersionUpload(latest)}
                          >
                            <Upload className="h-4 w-4" aria-hidden="true" />
                            New Version
                          </Button>
                        )}

                        {versions.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setExpandedGroups((p) => ({
                                ...p,
                                [groupId]: !p[groupId],
                              }))
                            }
                          >
                            <History className="h-4 w-4" aria-hidden="true" />
                            History ({versions.length})
                          </Button>
                        )}

                        {role === "admin" && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={busyId === latest.id}
                            onClick={() => void handleQuarantineToggle(latest)}
                          >
                            {isBlocked ? "Unblock" : "Quarantine"}
                          </Button>
                        )}

                        {canManage && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Archive ${latest.title}`}
                            disabled={busyId === latest.id}
                            onClick={() => void handleArchiveDoc(latest)}
                          >
                            <Trash2 className="h-4 w-4 text-muted-ink" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {isExpanded && versions.length > 1 && (
                      <div className="rounded-lg border border-border-soft bg-mist/50 p-3 text-xs">
                        <p className="font-semibold text-navy">Version History</p>
                        <ul className="mt-2 divide-y divide-border-soft">
                          {versions.map((ver) => (
                            <li
                              key={ver.id}
                              className="flex flex-wrap items-center justify-between gap-2 py-2"
                            >
                              <div>
                                <span className="font-semibold text-navy">v{ver.version}</span>{" "}
                                • {formatFileSize(ver.byte_size)} •{" "}
                                {formatDateInTimezone(ver.created_at, viewerTimezone, true)}
                                {ver.version_notes ? ` — ${ver.version_notes}` : ""}
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={busyId === ver.id || ver.scan_status === "blocked"}
                                onClick={() => void handleSignedDownload(ver.id)}
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                Get v{ver.version}
                              </Button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </section>
      )}

      {activeTab === "requests" && (
        <section aria-label="Document requests" className="space-y-3">
          {filteredRequests.length === 0 ? (
            <Card className="border-border-soft bg-white">
              <CardContent className="py-10 text-center text-sm text-muted-ink">
                No document requests recorded.
              </CardContent>
            </Card>
          ) : (
            filteredRequests.map((req) => (
              <Card key={req.id} className="border-border-soft bg-white">
                <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-heading text-base font-bold text-navy">
                        {req.title}
                      </h2>
                      <Badge className={`capitalize ${REQ_STATUS_STYLES[req.status]}`}>
                        {req.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-ink">
                      {req.organisation_name}
                      {req.due_at
                        ? ` • Due ${formatDateInTimezone(req.due_at, viewerTimezone)}`
                        : ""}
                    </p>
                    {req.instructions && (
                      <p className="mt-1 text-sm text-ink">{req.instructions}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {req.fulfilled_document_id && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busyId === req.fulfilled_document_id}
                        onClick={() => void handleSignedDownload(req.fulfilled_document_id!)}
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        Download Submission
                      </Button>
                    )}

                    {req.status === "open" && canUpload && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => startFulfillRequest(req)}
                      >
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        Fulfill &amp; Upload
                      </Button>
                    )}

                    {canManage && (
                      <>
                        <label htmlFor={`req-status-${req.id}`} className="sr-only">
                          Status for {req.title}
                        </label>
                        <Select
                          id={`req-status-${req.id}`}
                          value={req.status}
                          disabled={busyId === req.id}
                          onChange={(e) =>
                            void handleRequestStatusChange(
                              req.id,
                              e.target.value as DocumentRequestStatus
                            )
                          }
                          className="w-32"
                        >
                          {DOCUMENT_REQUEST_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </Select>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </section>
      )}
    </div>
  );
}

import { createHmac, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  createDocumentRequestRecord,
  generateSignedDocumentDownloadUrl,
  updateDocumentMetadata,
  uploadDocumentToVault,
} from "@/lib/portal/phase4-documents";
import {
  createCommentRecord,
  createEngagementRecord,
  createTaskRecord,
  updateTaskRecord,
} from "@/lib/portal/phase4-engagements-tasks";
import { exportAuditLogCsv, queryGovernanceAuditLog } from "@/lib/portal/phase4-governance";
import { CLIENT_DOCUMENTS_BUCKET } from "@/lib/portal/phase4-storage";

function loadEnvLocalIfMissing(): void {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvLocalIfMissing();

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

function decodeBase32(secret: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = secret.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (const ch of cleaned) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function generateTotpCode(secret: string, nowMs = Date.now()): string {
  const counter = Math.floor(nowMs / 1000 / 30);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const hmac = createHmac("sha1", decodeBase32(secret)).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);

  return String(binary % 1_000_000).padStart(6, "0");
}

function createStatelessAnonClient(): SupabaseClient {
  return createClient(SUPABASE_URL!, PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function enrollAndVerifyTotp(client: SupabaseClient): Promise<void> {
  const { data: enrollData, error: enrollError } = await client.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Phase 4 Integration Test",
  });
  if (enrollError || !enrollData) {
    throw new Error(`MFA enroll failed: ${enrollError?.message}`);
  }

  const { data: challengeData, error: challengeError } = await client.auth.mfa.challenge({
    factorId: enrollData.id,
  });
  if (challengeError || !challengeData) {
    throw new Error(`MFA challenge failed: ${challengeError?.message}`);
  }

  const code = generateTotpCode(enrollData.totp.secret);
  const { error: verifyError } = await client.auth.mfa.verify({
    factorId: enrollData.id,
    challengeId: challengeData.id,
    code,
  });
  if (verifyError) {
    throw new Error(`MFA verify failed: ${verifyError.message}`);
  }
}

describe("Phase 4 Live Engagements, Recurring Tasks, Document Vault & Governance", () => {
  const runId = randomUUID().slice(0, 8);
  const orgAId = randomUUID();
  const orgBId = randomUUID();
  const createdUserIds: string[] = [];
  const uploadedStoragePaths: string[] = [];

  let serviceClient: SupabaseClient;
  let adminClient: SupabaseClient;
  let staffClient: SupabaseClient;
  let contractorClient: SupabaseClient;
  let clientAClient: SupabaseClient;
  let clientBClient: SupabaseClient;

  let adminId = "";
  let staffId = "";
  let contractorId = "";
  let clientAId = "";
  let clientBId = "";

  async function createAuthenticatedUser(params: {
    label: string;
    role: "admin" | "staff" | "contractor" | "client";
    fullName: string;
    withMfa: boolean;
  }): Promise<{ userId: string; client: SupabaseClient }> {
    const email = `p4-${params.label}-${runId}@tolione-test.invalid`;
    const password = `TGS!${randomBytes(18).toString("hex")}a1`;

    const { data, error } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) {
      throw new Error(`Failed creating test user (${params.label}): ${error?.message}`);
    }

    const userId = data.user.id;
    createdUserIds.push(userId);

    const { error: profileError } = await serviceClient.from("profiles").insert({
      id: userId,
      email,
      full_name: params.fullName,
      role: params.role,
      timezone: "UTC",
      is_active: true,
    });
    if (profileError) {
      throw new Error(`Failed inserting profile (${params.label}): ${profileError.message}`);
    }

    const client = createStatelessAnonClient();
    const { error: signInError } = await client.auth.signInWithPassword({ email, password });
    if (signInError) {
      throw new Error(`Failed signing in (${params.label}): ${signInError.message}`);
    }
    if (params.withMfa) {
      await enrollAndVerifyTotp(client);
    }
    return { userId, client };
  }

  beforeAll(async () => {
    if (!SUPABASE_URL || !PUBLISHABLE_KEY || !SERVICE_ROLE_KEY) {
      throw new Error("Missing Supabase env vars for Phase 4 integration tests.");
    }

    vi.stubEnv("RESEND_API_KEY", "");
    serviceClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    await serviceClient.from("organisations").insert([
      {
        id: orgAId,
        name: `Fictional Phase4 Org A ${runId}`,
        country: "Canada",
        timezone: "America/Toronto",
        services: ["books", "grants"],
        status: "active",
      },
      {
        id: orgBId,
        name: `Fictional Phase4 Org B ${runId}`,
        country: "Kenya",
        timezone: "Africa/Nairobi",
        services: ["management"],
        status: "active",
      },
    ]);

    const [adminRes, staffRes, contractorRes, clientARes, clientBRes] =
      await Promise.all([
        createAuthenticatedUser({
          label: "admin",
          role: "admin",
          fullName: "Fictional P4 Admin",
          withMfa: true,
        }),
        createAuthenticatedUser({
          label: "staff",
          role: "staff",
          fullName: "Fictional P4 Staff",
          withMfa: true,
        }),
        createAuthenticatedUser({
          label: "contractor",
          role: "contractor",
          fullName: "Fictional P4 Contractor",
          withMfa: true,
        }),
        createAuthenticatedUser({
          label: "clienta",
          role: "client",
          fullName: "Fictional P4 Client A",
          withMfa: false,
        }),
        createAuthenticatedUser({
          label: "clientb",
          role: "client",
          fullName: "Fictional P4 Client B",
          withMfa: false,
        }),
      ]);

    adminId = adminRes.userId;
    adminClient = adminRes.client;
    staffId = staffRes.userId;
    staffClient = staffRes.client;
    contractorId = contractorRes.userId;
    contractorClient = contractorRes.client;
    clientAId = clientARes.userId;
    clientAClient = clientARes.client;
    clientBId = clientBRes.userId;
    clientBClient = clientBRes.client;

    await serviceClient.from("contractors").insert({
      profile_id: contractorId,
      primary_track: "books",
      status: "active",
      agreement_signed: true,
      confidentiality_signed: true,
    });

    await serviceClient.from("assignments").insert([
      {
        profile_id: staffId,
        organisation_id: orgAId,
        assignment_role: "staff",
        is_active: true,
      },
      {
        profile_id: contractorId,
        organisation_id: orgAId,
        assignment_role: "contractor",
        is_active: true,
      },
    ]);

    await serviceClient.from("memberships").insert([
      {
        profile_id: clientAId,
        organisation_id: orgAId,
        is_active: true,
      },
      {
        profile_id: clientBId,
        organisation_id: orgBId,
        is_active: true,
      },
    ]);
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (!serviceClient) return;

    if (uploadedStoragePaths.length > 0) {
      await serviceClient.storage
        .from(CLIENT_DOCUMENTS_BUCKET)
        .remove(uploadedStoragePaths);
    }

    await serviceClient.from("organisations").delete().in("id", [orgAId, orgBId]);
    for (const uId of createdUserIds) {
      await serviceClient.from("contractors").delete().eq("profile_id", uId);
      const { error } = await serviceClient.auth.admin.deleteUser(uId);
      if (error) {
        throw new Error(`Failed cleaning up user ${uId}: ${error.message}`);
      }
    }
  });

  it("instantiates template tasks, enforces contractor reviewer gates, spawns recurring tasks, and isolates comments", async () => {
    const createdEng = await createEngagementRecord({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      input: {
        organisationId: orgAId,
        templateId: "00000000-0000-4000-8000-000000000401", // Monthly Close
        title: "FY26 Monthly Close Cycle",
        servicePillar: "books",
        engagementModel: "retainer",
        status: "active",
        notes: "Standard monthly deliverables.",
        startDate: "2026-06-01",
      },
      ipAddress: "127.0.0.1",
    });

    expect(createdEng.spawnedTaskCount).toBe(4);

    // Staff creates a monthly recurring task with contractor as assignee & staff as reviewer
    const task = await createTaskRecord({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      input: {
        organisationId: orgAId,
        engagementId: createdEng.engagement.id,
        title: "Reconcile June Bank Feed",
        description: "Verify all restricted grant transfers.",
        assigneeId: contractorId,
        reviewerId: staffId,
        dueAt: "2026-06-15T17:00:00.000Z",
        recurrenceRule: "monthly",
        status: "todo",
        visibility: "internal",
      },
      origin: "https://tolione.example.invalid",
      ipAddress: null,
    });

    // Contractor cannot edit task metadata/visibility or bypass reviewer to mark done
    await expect(
      updateTaskRecord({
        supabase: contractorClient,
        actor: { id: contractorId, role: "contractor" },
        taskId: String(task.id),
        input: { visibility: "client_shared" },
        origin: "https://tolione.example.invalid",
        ipAddress: null,
      })
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      updateTaskRecord({
        supabase: contractorClient,
        actor: { id: contractorId, role: "contractor" },
        taskId: String(task.id),
        input: { status: "done" },
        origin: "https://tolione.example.invalid",
        ipAddress: null,
      })
    ).rejects.toMatchObject({ status: 403 });

    // Contractor moves task to in_review -> notifies staff reviewer
    const reviewed = await updateTaskRecord({
      supabase: contractorClient,
      actor: { id: contractorId, role: "contractor" },
      taskId: String(task.id),
      input: { status: "in_review" },
      origin: "https://tolione.example.invalid",
      ipAddress: null,
    });
    expect(reviewed.task.status).toBe("in_review");

    // Staff approves Done -> spawns July occurrence automatically
    const completed = await updateTaskRecord({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      taskId: String(task.id),
      input: { status: "done" },
      origin: "https://tolione.example.invalid",
      ipAddress: null,
    });
    expect(completed.task.status).toBe("done");
    expect(completed.nextRecurringTask).toBeTruthy();
    expect(String(completed.nextRecurringTask?.due_at)).toContain("2026-07-15");

    // Scoped comments check: client sees only client_shared tasks/comments and cannot post internal
    const sharedTask = await createTaskRecord({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      input: {
        organisationId: orgAId,
        engagementId: createdEng.engagement.id,
        title: "Confirm Board Resolution",
        description: "",
        status: "todo",
        visibility: "client_shared",
      },
      origin: "https://tolione.example.invalid",
      ipAddress: null,
    });

    await createCommentRecord({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      input: {
        organisationId: orgAId,
        entityType: "task",
        entityId: String(sharedTask.id),
        body: "INTERNAL ONLY COMMENT",
        visibility: "internal",
      },
      origin: "https://tolione.example.invalid",
      ipAddress: null,
    });

    await createCommentRecord({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      input: {
        organisationId: orgAId,
        entityType: "task",
        entityId: String(sharedTask.id),
        body: "CLIENT SHARED COMMENT",
        visibility: "client_shared",
      },
      origin: "https://tolione.example.invalid",
      ipAddress: null,
    });

    const { data: clientVisibleComments } = await clientAClient
      .from("comments")
      .select("body, visibility")
      .eq("entity_id", sharedTask.id);
    expect(clientVisibleComments).toHaveLength(1);
    expect(clientVisibleComments?.[0]?.body).toBe("CLIENT SHARED COMMENT");

    await expect(
      createCommentRecord({
        supabase: clientAClient,
        actor: { id: clientAId, role: "client" },
        input: {
          organisationId: orgAId,
          entityType: "task",
          entityId: String(sharedTask.id),
          body: "Attempt internal",
          visibility: "internal",
        },
        origin: "https://tolione.example.invalid",
        ipAddress: null,
      })
    ).rejects.toMatchObject({ status: 403 });
  }, 30_000);

  it("enforces document visibility, versioning, quarantine blocks, request fulfillment, and private signed URLs", async () => {
    const samplePdfBytes = Buffer.from("%PDF-1.4\n%Phase 4 Sample Document\n", "utf8");

    // Admin uploads admin_only document
    const adminDoc = await uploadDocumentToVault({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      organisationId: orgAId,
      folderPath: "/Governance",
      title: "Admin Engagement Risk Review",
      visibility: "admin_only",
      versionNotes: "Initial internal assessment",
      fileName: "risk-review.pdf",
      mimeType: "application/pdf",
      fileBuffer: samplePdfBytes,
      origin: "https://tolione.example.invalid",
      ipAddress: null,
    });
    uploadedStoragePaths.push(String(adminDoc.storage_path));

    // Staff uploads staff_and_assigned doc v1 & then v2; cannot read admin_only doc
    const { data: staffVisibleDocs } = await staffClient
      .from("documents")
      .select("id")
      .eq("id", adminDoc.id);
    expect(staffVisibleDocs).toEqual([]);

    const staffDocV1 = await uploadDocumentToVault({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      organisationId: orgAId,
      folderPath: "/Close",
      title: "Monthly Trial Balance",
      visibility: "staff_and_assigned",
      versionNotes: "Draft v1",
      fileName: "trial-balance.csv",
      mimeType: "text/csv",
      fileBuffer: Buffer.from("Account,Debit,Credit\n1000,100,0\n", "utf8"),
      origin: "https://tolione.example.invalid",
      ipAddress: null,
    });
    uploadedStoragePaths.push(String(staffDocV1.storage_path));

    const staffDocV2 = await uploadDocumentToVault({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      organisationId: orgAId,
      folderPath: "/Close",
      title: "Monthly Trial Balance",
      visibility: "staff_and_assigned",
      versionNotes: "Adjusted bank fee",
      existingDocumentId: String(staffDocV1.id),
      fileName: "trial-balance-v2.csv",
      mimeType: "text/csv",
      fileBuffer: Buffer.from("Account,Debit,Credit\n1000,125,0\n", "utf8"),
      origin: "https://tolione.example.invalid",
      ipAddress: null,
    });
    uploadedStoragePaths.push(String(staffDocV2.storage_path));
    expect(staffDocV2.version).toBe(2);
    expect(staffDocV2.document_group_id).toBe(staffDocV1.document_group_id);

    // Contractor cannot upload documents
    await expect(
      uploadDocumentToVault({
        supabase: contractorClient,
        actor: { id: contractorId, role: "contractor" },
        organisationId: orgAId,
        folderPath: "/",
        title: "Unauthorized Contractor Upload",
        visibility: "staff_and_assigned",
        versionNotes: "",
        fileName: "note.txt",
        mimeType: "text/plain",
        fileBuffer: Buffer.from("test", "utf8"),
        origin: "https://tolione.example.invalid",
        ipAddress: null,
      })
    ).rejects.toMatchObject({ status: 403 });

    // Staff creates Document Request -> Client A fulfills with client_shared upload & downloads via signed URL
    const reqRow = await createDocumentRequestRecord({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      input: {
        organisationId: orgAId,
        title: "Upload Signed Audit Consent",
        instructions: "PDF signed by Executive Director.",
      },
      origin: "https://tolione.example.invalid",
      ipAddress: null,
    });

    const clientUpload = await uploadDocumentToVault({
      supabase: clientAClient,
      actor: { id: clientAId, role: "client" },
      organisationId: orgAId,
      folderPath: "/Client-Submissions",
      title: "Signed Audit Consent",
      visibility: "client_shared",
      versionNotes: "Signed copy",
      documentRequestId: String(reqRow.id),
      fileName: "audit-consent.pdf",
      mimeType: "application/pdf",
      fileBuffer: samplePdfBytes,
      origin: "https://tolione.example.invalid",
      ipAddress: "127.0.0.1",
    });
    uploadedStoragePaths.push(String(clientUpload.storage_path));

    // Request is now submitted
    const { data: updatedReq } = await staffClient
      .from("document_requests")
      .select("status, fulfilled_document_id")
      .eq("id", reqRow.id)
      .single();
    expect(updatedReq?.status).toBe("submitted");
    expect(updatedReq?.fulfilled_document_id).toBe(clientUpload.id);

    // Client A can download own shared doc via 60s signed URL, but NOT staffDocV2 or Client B cross-org docs
    const signed = await generateSignedDocumentDownloadUrl({
      supabase: clientAClient,
      actor: { id: clientAId, role: "client" },
      documentId: String(clientUpload.id),
      ipAddress: "127.0.0.1",
    });
    expect(signed.signedUrl).toContain("token=");

    await expect(
      generateSignedDocumentDownloadUrl({
        supabase: clientAClient,
        actor: { id: clientAId, role: "client" },
        documentId: String(staffDocV2.id),
        ipAddress: null,
      })
    ).rejects.toMatchObject({ status: 404 });

    await expect(
      generateSignedDocumentDownloadUrl({
        supabase: clientBClient,
        actor: { id: clientBId, role: "client" },
        documentId: String(clientUpload.id),
        ipAddress: null,
      })
    ).rejects.toMatchObject({ status: 404 });

    // Admin quarantines upload -> downloads blocked for everyone
    await updateDocumentMetadata({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      documentId: String(clientUpload.id),
      input: { scanStatus: "blocked" },
      ipAddress: null,
    });

    await expect(
      generateSignedDocumentDownloadUrl({
        supabase: clientAClient,
        actor: { id: clientAId, role: "client" },
        documentId: String(clientUpload.id),
        ipAddress: null,
      })
    ).rejects.toMatchObject({ status: 403 });
  }, 30_000);

  it("restricts governance audit trail and CSV export to AAL2 Administrators and logs downloads/exports", async () => {
    await expect(
      queryGovernanceAuditLog(staffClient, { id: staffId, role: "staff" })
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      exportAuditLogCsv({
        supabase: contractorClient,
        actor: { id: contractorId, role: "contractor" },
        filters: {},
        ipAddress: null,
      })
    ).rejects.toMatchObject({ status: 403 });

    const csv = await exportAuditLogCsv({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      filters: {},
      ipAddress: "127.0.0.1",
    });
    expect(csv).toContain("created_at_utc,action,entity_type");
    expect(csv).toContain("document_downloaded");
    expect(csv).toContain("task_recurrence_spawned");

    const auditAfter = await queryGovernanceAuditLog(adminClient, {
      id: adminId,
      role: "admin",
    });
    expect(auditAfter.some((e) => e.action === "audit_log_exported")).toBe(true);
  }, 20_000);
});

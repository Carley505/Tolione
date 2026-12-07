import { createHmac, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

function loadEnvLocal(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const result: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return result;

  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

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

async function assertCleanA11yAndLayout(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(hasOverflow).toBe(false);

  const axeResults = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axeResults.violations).toEqual([]);
}

async function signInAdminWithFreshTotp(
  page: Page,
  email: string,
  password: string
): Promise<void> {
  await page.goto("/portal/login", { waitUntil: "networkidle" });
  await page.getByLabel(/work email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /^sign in$/i }).click();

  await expect(page).toHaveURL(/\/portal\/mfa/);
  const secretCode = page.locator("code").first();
  await expect(secretCode).toBeVisible({ timeout: 15000 });
  const rawSecret = (await secretCode.textContent())?.trim() ?? "";

  const totp = generateTotpCode(rawSecret);
  await page.getByLabel(/6-digit verification code/i).fill(totp);
  await page.getByRole("button", { name: /verify & enter portal/i }).click();
  await expect(page).toHaveURL(/\/portal$/, { timeout: 15000 });
}

const VIEWPORTS = [
  { name: "mobile-375", width: 375, height: 812 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

test.describe("Phase 4 Engagements, Recurring Tasks, Document Vault & Governance", () => {
  test.describe.configure({ mode: "serial" });

  const runId = randomUUID().slice(0, 8);
  const orgId = randomUUID();
  const docReqId = randomUUID();

  let serviceClient: SupabaseClient | null = null;
  let adminEmail = "";
  let adminPassword = "";
  let responsiveAdminEmail = "";
  let responsiveAdminPassword = "";
  let clientEmail = "";
  let clientPassword = "";
  let adminUserId = "";
  let responsiveAdminUserId = "";
  let clientUserId = "";

  test.beforeAll(async () => {
    const localEnv = loadEnvLocal();
    const url =
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      localEnv.NEXT_PUBLIC_SUPABASE_URL ||
      localEnv.SUPABASE_URL;
    const serviceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || localEnv.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceKey) {
      throw new Error("Missing Supabase env vars for Phase 4 Playwright suite.");
    }

    serviceClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    await serviceClient.from("organisations").insert({
      id: orgId,
      name: `Fictional Phase4 Charity ${runId}`,
      country: "Canada",
      timezone: "America/Toronto",
      services: ["books", "grants"],
      status: "active",
    });

    adminEmail = `p4e2e-admin-${runId}@tolione-test.invalid`;
    adminPassword = `TGS!${randomBytes(16).toString("hex")}a1`;
    const adminRes = await serviceClient.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
    });
    if (adminRes.error || !adminRes.data.user) {
      throw new Error(`Failed creating E2E Admin: ${adminRes.error?.message}`);
    }
    adminUserId = adminRes.data.user.id;
    await serviceClient.from("profiles").insert({
      id: adminUserId,
      email: adminEmail,
      full_name: "Fictional Phase4 Admin",
      role: "admin",
      timezone: "UTC",
      is_active: true,
    });

    responsiveAdminEmail = `p4e2e-resp-${runId}@tolione-test.invalid`;
    responsiveAdminPassword = `TGS!${randomBytes(16).toString("hex")}b2`;
    const respRes = await serviceClient.auth.admin.createUser({
      email: responsiveAdminEmail,
      password: responsiveAdminPassword,
      email_confirm: true,
    });
    if (respRes.error || !respRes.data.user) {
      throw new Error(`Failed creating E2E Responsive Admin: ${respRes.error?.message}`);
    }
    responsiveAdminUserId = respRes.data.user.id;
    await serviceClient.from("profiles").insert({
      id: responsiveAdminUserId,
      email: responsiveAdminEmail,
      full_name: "Fictional Responsive P4 Admin",
      role: "admin",
      timezone: "UTC",
      is_active: true,
    });

    clientEmail = `p4e2e-client-${runId}@tolione-test.invalid`;
    clientPassword = `TGS!${randomBytes(16).toString("hex")}c3`;
    const clientRes = await serviceClient.auth.admin.createUser({
      email: clientEmail,
      password: clientPassword,
      email_confirm: true,
    });
    if (clientRes.error || !clientRes.data.user) {
      throw new Error(`Failed creating E2E Client: ${clientRes.error?.message}`);
    }
    clientUserId = clientRes.data.user.id;
    await serviceClient.from("profiles").insert({
      id: clientUserId,
      email: clientEmail,
      full_name: "Fictional Phase4 Client",
      role: "client",
      timezone: "America/Toronto",
      is_active: true,
    });
    await serviceClient.from("memberships").insert({
      profile_id: clientUserId,
      organisation_id: orgId,
      is_active: true,
    });

    await serviceClient.from("document_requests").insert({
      id: docReqId,
      organisation_id: orgId,
      title: `Signed Board Minutes ${runId}`,
      instructions: "Upload PDF or TXT summary of signed June minutes.",
      requested_by: adminUserId,
      status: "open",
    });
  });

  test.afterAll(async () => {
    if (!serviceClient) return;

    const { data: docs } = await serviceClient
      .from("documents")
      .select("storage_path")
      .eq("organisation_id", orgId);
    const paths = (docs ?? []).map((d) => String(d.storage_path)).filter(Boolean);
    if (paths.length > 0) {
      await serviceClient.storage.from("client-documents").remove(paths);
    }

    await serviceClient.from("organisations").delete().eq("id", orgId);

    for (const uId of [adminUserId, responsiveAdminUserId, clientUserId]) {
      if (uId) await serviceClient.auth.admin.deleteUser(uId);
    }
  });

  test("allows Client Member to fulfill document request in Vault and blocks Admin/Tasks/Governance routes", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.goto("/portal/login", { waitUntil: "networkidle" });
    await page.getByLabel(/work email/i).fill(clientEmail);
    await page.getByLabel(/password/i).fill(clientPassword);
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/portal$/);

    // Client denied /portal/tasks and /portal/governance
    await page.goto("/portal/tasks", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal$/);

    await page.goto("/portal/governance", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal$/);

    // Client fulfills open Document Request cleanly
    await page.goto("/portal/documents?tab=requests", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: `Signed Board Minutes ${runId}` })
    ).toBeVisible();
    await assertCleanA11yAndLayout(page);

    await page.getByRole("button", { name: /fulfill & upload/i }).click();
    await page.getByLabel(/select file/i).setInputFiles({
      name: `board-minutes-${runId}.pdf`,
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%Sample signed board minutes\n", "utf8"),
    });
    await page.getByRole("button", { name: /upload encrypted file/i }).click();
    await expect(page.getByText(/submitted request/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("submitted", { exact: true }).first()).toBeVisible();

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });

  test("executes Admin Engagements template -> Multi-view Recurring Tasks -> Vault versioning -> Governance audit trail", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await signInAdminWithFreshTotp(page, adminEmail, adminPassword);

    // 1. Engagements: instantiate Monthly Close template
    await page.goto("/portal/engagements", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);

    await page.getByRole("button", { name: /new engagement/i }).click();
    await page
      .getByLabel(/client organisation/i)
      .selectOption(orgId);
    await page
      .getByLabel(/starter template/i)
      .selectOption("00000000-0000-4000-8000-000000000401");
    await page
      .getByLabel(/engagement title/i)
      .fill(`Monthly Close Engagement ${runId}`);
    await page.getByRole("button", { name: /create engagement/i }).click();
    await expect(page.getByText(/4 template starter tasks/i)).toBeVisible({
      timeout: 15000,
    });

    // 2. Tasks: verify List, Board, Calendar views + Comment + Recurring task spawn on Done
    await page.goto("/portal/tasks", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);

    await page.getByRole("tab", { name: /^board$/i }).click();
    await assertCleanA11yAndLayout(page);

    await page.getByRole("tab", { name: /^calendar$/i }).click();
    await assertCleanA11yAndLayout(page);

    await page.getByRole("tab", { name: /^list$/i }).click();
    await page.getByLabel(/filter by organisation/i).selectOption(orgId);

    const statusSelect = page
      .getByLabel(/status for collect bank & card statements/i)
      .first();
    await statusSelect.selectOption("done");
    await expect(page.getByText(/next recurring occurrence scheduled/i)).toBeVisible({
      timeout: 15000,
    });

    await page.getByRole("button", { name: /details & discussion/i }).first().click();
    await page.getByLabel(/add task update/i).fill(`Task note verified ${runId}`);
    await page.getByRole("button", { name: /post comment/i }).click();
    await expect(page.getByText(/comment posted/i)).toBeVisible();

    // 3. Document Vault: upload file + v2 version + check quarantine
    await page.goto("/portal/documents", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);

    await page.getByRole("button", { name: /upload file/i }).click();
    await page.getByLabel(/client organisation/i).selectOption(orgId);
    await page.getByLabel(/document title/i).fill(`Audit Schedule ${runId}`);
    await page.getByLabel(/select file/i).setInputFiles({
      name: `schedule-v1-${runId}.csv`,
      mimeType: "text/csv",
      buffer: Buffer.from("Fund,Amount\nGeneral,5000\n", "utf8"),
    });
    await page.getByRole("button", { name: /upload encrypted file/i }).click();
    await expect(page.getByText(new RegExp(`Uploaded "Audit Schedule ${runId}"`))).toBeVisible({
      timeout: 15000,
    });

    await page.getByRole("button", { name: /new version/i }).first().click();
    await page.getByLabel(/version notes/i).fill("Updated closing entries");
    await page.getByLabel(/select file/i).setInputFiles({
      name: `schedule-v2-${runId}.csv`,
      mimeType: "text/csv",
      buffer: Buffer.from("Fund,Amount\nGeneral,5500\n", "utf8"),
    });
    await page.getByRole("button", { name: /upload encrypted file/i }).click();
    await expect(page.getByText(/uploaded version v2/i)).toBeVisible({
      timeout: 15000,
    });

    // 4. Governance: audit trail + export link + notifications bell
    await page.goto("/portal/governance", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);
    await expect(page.getByText(/immutable audit trail/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /export audit csv/i })).toBeVisible();

    await page.getByRole("button", { name: /notifications/i }).click();
    await expect(page.getByRole("region", { name: /recent notifications/i })).toBeVisible();

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });

  test("verifies responsive layout and WCAG 2.2 AA across Phase 4 modules at 375px, 768px, and 1440px", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await signInAdminWithFreshTotp(
      page,
      responsiveAdminEmail,
      responsiveAdminPassword
    );

    const screenshotDir = process.env.CAPTURE_PORTAL_SCREENSHOTS_DIR?.trim();
    const routes = [
      { url: "/portal/engagements", shot: "portal-engagements" },
      { url: "/portal/tasks", shot: "portal-tasks" },
      { url: "/portal/documents", shot: "portal-documents" },
      { url: "/portal/governance", shot: "portal-governance" },
    ] as const;

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const route of routes) {
        await page.goto(route.url, { waitUntil: "networkidle" });
        await assertCleanA11yAndLayout(page);
        if (screenshotDir) {
          fs.mkdirSync(screenshotDir, { recursive: true });
          await page.screenshot({
            path: path.join(screenshotDir, `${route.shot}-${viewport.name}.png`),
            fullPage: true,
          });
        }
      }
    }

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });
});

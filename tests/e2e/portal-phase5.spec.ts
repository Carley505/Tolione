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

test.describe("Phase 5 Grants, Time, Invoices/Payouts & Reports", () => {
  test.describe.configure({ mode: "serial" });

  const runId = randomUUID().slice(0, 8);
  const orgId = randomUUID();
  const taskId = randomUUID();

  let serviceClient: SupabaseClient | null = null;
  let adminEmail = "";
  let adminPassword = "";
  let responsiveAdminEmail = "";
  let responsiveAdminPassword = "";
  let contractorEmail = "";
  let contractorPassword = "";
  let clientEmail = "";
  let clientPassword = "";

  let adminUserId = "";
  let responsiveAdminUserId = "";
  let contractorUserId = "";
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
      throw new Error("Missing Supabase env vars for Phase 5 Playwright suite.");
    }

    serviceClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    await serviceClient.from("organisations").insert({
      id: orgId,
      name: `Fictional Phase5 NGO ${runId}`,
      country: "Kenya",
      timezone: "Africa/Nairobi",
      services: ["grants", "books"],
      status: "active",
    });

    const provision = async (
      tag: string,
      role: "admin" | "contractor" | "client",
      fullName: string
    ) => {
      const email = `p5e2e-${tag}-${runId}@tolione-test.invalid`;
      const password = `TGS!${randomBytes(16).toString("hex")}a1`;
      const res = await serviceClient!.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (res.error || !res.data.user) {
        throw new Error(`Failed creating E2E ${role}: ${res.error?.message}`);
      }
      await serviceClient!.from("profiles").insert({
        id: res.data.user.id,
        email,
        full_name: fullName,
        role,
        timezone: "UTC",
        is_active: true,
      });
      return { userId: res.data.user.id, email, password };
    };

    const a1 = await provision("admin", "admin", "Fictional Phase5 Admin");
    adminUserId = a1.userId;
    adminEmail = a1.email;
    adminPassword = a1.password;

    const a2 = await provision("resp", "admin", "Fictional Phase5 Responsive");
    responsiveAdminUserId = a2.userId;
    responsiveAdminEmail = a2.email;
    responsiveAdminPassword = a2.password;

    const c1 = await provision("ctr", "contractor", "Fictional Phase5 Contractor");
    contractorUserId = c1.userId;
    contractorEmail = c1.email;
    contractorPassword = c1.password;

    const { data: ctrRow } = await serviceClient
      .from("contractors")
      .insert({
        profile_id: contractorUserId,
        primary_track: "grants",
        skills: ["Grant Writing"],
        availability: "20 hrs/week",
        agreement_signed: true,
        confidentiality_signed: true,
        status: "active",
      })
      .select("id")
      .single();

    await serviceClient.from("contractor_admin_records").insert({
      contractor_id: ctrRow!.id,
      hourly_rate_minor: 5000,
      currency_code: "USD",
    });

    await serviceClient.from("assignments").insert({
      profile_id: contractorUserId,
      organisation_id: orgId,
      assignment_role: "contractor",
      is_active: true,
    });

    await serviceClient.from("tasks").insert({
      id: taskId,
      organisation_id: orgId,
      title: `Proposal Budget Task ${runId}`,
      assignee_id: contractorUserId,
      status: "in_progress",
      visibility: "internal",
    });

    const cl1 = await provision("client", "client", "Fictional Phase5 Client");
    clientUserId = cl1.userId;
    clientEmail = cl1.email;
    clientPassword = cl1.password;
    await serviceClient.from("memberships").insert({
      profile_id: clientUserId,
      organisation_id: orgId,
      is_active: true,
    });
  });

  test.afterAll(async () => {
    if (!serviceClient) return;
    await serviceClient
      .from("payouts")
      .delete()
      .eq("contractor_profile_id", contractorUserId);
    await serviceClient.from("organisations").delete().eq("id", orgId);

    for (const uId of [
      adminUserId,
      responsiveAdminUserId,
      contractorUserId,
      clientUserId,
    ]) {
      if (uId) await serviceClient.auth.admin.deleteUser(uId);
    }
  });

  test("Contractor logs & submits time entry and stays blocked from /portal/billing and /portal/reports", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.goto("/portal/login", { waitUntil: "networkidle" });
    await page.getByLabel(/work email/i).fill(contractorEmail);
    await page.getByLabel(/password/i).fill(contractorPassword);
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/portal$/);

    await page.goto("/portal/billing", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal$/);

    await page.goto("/portal/reports", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal$/);

    await page.goto("/portal/time", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);

    await page.getByLabel(/duration \(minutes\)/i).fill("90");
    await page
      .getByLabel(/work summary notes/i)
      .fill(`Prepared grant budget lines ${runId}`);
    await page.getByRole("button", { name: /submit for approval/i }).click();

    await expect(page.getByText(/time entry submitted for review/i)).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText(`Prepared grant budget lines ${runId}`)).toBeVisible();

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });

  test("Admin executes Grants evidence -> Time approval -> Invoice + Payout -> Reports CSV & Client invoice view", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await signInAdminWithFreshTotp(page, adminEmail, adminPassword);

    // 1. Grants pipeline: create opportunity + evidence claim
    await page.goto("/portal/grants", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);

    await page.getByRole("button", { name: /new grant opportunity/i }).click();
    await page.locator("#grant-org").selectOption(orgId);
    await page.locator("#grant-funder").fill(`Fictional Funder ${runId}`);
    await page.locator("#grant-opportunity").fill(`Health Clinic Grant ${runId}`);
    await page.locator("#grant-amount").fill("20000.00");
    await page.locator("#grant-stage").selectOption("drafting");
    await page.getByRole("button", { name: /save grant opportunity/i }).click();
    await expect(page.getByText(/grant opportunity added to pipeline/i)).toBeVisible({
      timeout: 15000,
    });

    await page.locator("#ev-claim").fill(`Served 310 mothers cleanly ${runId}`);
    await page.locator("#ev-source").fill("Annual Clinic Log p.2");
    await page.getByRole("button", { name: /link evidence claim/i }).click();
    await expect(page.getByText(/supporting grant evidence added/i)).toBeVisible({
      timeout: 15000,
    });

    // 2. Time approval: approve contractor entry
    await page.goto("/portal/time", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);
    await expect(page.getByText(`Prepared grant budget lines ${runId}`)).toBeVisible();
    await page.getByRole("button", { name: /^approve$/i }).first().click();
    await expect(page.getByText(/time entry approved/i)).toBeVisible({
      timeout: 15000,
    });

    // 3. Billing: create & send invoice + generate payout from approved time
    await page.goto("/portal/billing", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);

    await page.getByRole("button", { name: /new invoice/i }).click();
    await page.locator("#inv-org").selectOption(orgId);
    await page.locator("#inv-number").fill(`INV-P5-${runId}`);
    await page.getByRole("button", { name: /save & send to client/i }).click();
    await expect(page.getByText(/invoice created and sent to client portal/i)).toBeVisible({
      timeout: 15000,
    });

    // Verify statement print route renders cleanly
    await page.getByRole("link", { name: /statement \/ print/i }).first().click();
    await expect(page.getByRole("heading", { name: new RegExp(`INV-P5-${runId}`) })).toBeVisible();
    await assertCleanA11yAndLayout(page);

    await page.goto("/portal/billing", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /contractor payouts/i }).click();
    await page.getByRole("button", { name: /record contractor payout/i }).click();
    await page.locator("#pay-contractor").selectOption(contractorUserId);
    await page.locator("#pay-ref").fill(`EFT-P5-${runId}`);
    await page.getByRole("button", { name: /save payout schedule/i }).click();
    await expect(page.getByText(/contractor payout recorded/i)).toBeVisible({
      timeout: 15000,
    });

    // 4. Reports: inspect tabs & CSV export link
    await page.goto("/portal/reports", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);
    await expect(page.getByRole("link", { name: /export active report csv/i })).toBeVisible();
    await page.getByRole("button", { name: /hours by client/i }).click();
    await assertCleanA11yAndLayout(page);
    await page.getByRole("button", { name: /grant results/i }).click();
    await assertCleanA11yAndLayout(page);

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);

    // 5. Client signs in -> sees issued invoice & grant summary, blocked from /portal/time & /portal/reports
    await page.goto("/portal/login", { waitUntil: "networkidle" });
    await page.getByLabel(/work email/i).fill(clientEmail);
    await page.getByLabel(/password/i).fill(clientPassword);
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/portal$/);

    await page.goto("/portal/billing", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);
    await expect(page.getByText(`INV-P5-${runId}`)).toBeVisible();

    await page.goto("/portal/time", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal$/);

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });

  test("verifies responsive layout and WCAG 2.2 AA across Phase 5 routes at 375px, 768px, and 1440px", async ({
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
      { url: "/portal/grants", shot: "portal-grants" },
      { url: "/portal/time", shot: "portal-time" },
      { url: "/portal/billing", shot: "portal-billing" },
      { url: "/portal/reports", shot: "portal-reports" },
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

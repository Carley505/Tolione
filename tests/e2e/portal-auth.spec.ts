import { randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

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

const VIEWPORTS = [
  { name: "mobile-375", width: 375, height: 812 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

const PUBLIC_PORTAL_VIEWS = ["/portal/login", "/portal/set-password"] as const;

for (const viewport of VIEWPORTS) {
  test.describe(`Portal public auth views (${viewport.name})`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const route of PUBLIC_PORTAL_VIEWS) {
      test(`renders ${route} cleanly without overflow or WCAG 2.2 AA violations`, async ({
        page,
      }) => {
        const consoleErrors: string[] = [];
        page.on("console", (msg) => {
          if (msg.type() === "error") consoleErrors.push(msg.text());
        });
        page.on("pageerror", (err) => {
          consoleErrors.push(err.message);
        });

        const response = await page.goto(route, { waitUntil: "networkidle" });
        expect(response?.status()).toBe(200);

        await expect(page.locator("h1")).toBeVisible();
        await expect(page.locator("header")).toBeVisible();
        await expect(page.locator("main")).toBeVisible();
        await expect(page.locator("footer")).toBeVisible();

        const hasOverflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth
        );
        expect(hasOverflow).toBe(false);

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();

        expect(axeResults.violations).toEqual([]);
        expect(consoleErrors).toEqual([]);

        const screenshotDir = process.env.CAPTURE_PORTAL_SCREENSHOTS_DIR?.trim();
        if (screenshotDir && route === "/portal/login") {
          fs.mkdirSync(screenshotDir, { recursive: true });
          await page.screenshot({
            path: path.join(screenshotDir, `portal-login-${viewport.name}.png`),
            fullPage: true,
          });
        }
      });
    }
  });
}

test.describe("Portal invite-only auth guards & role flows", () => {
  test.describe.configure({ mode: "serial" });
  const runId = randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  const createdOrgId = randomUUID();
  let serviceClient: SupabaseClient | null = null;
  let adminEmail = "";
  let adminPassword = "";
  let clientEmail = "";
  let clientPassword = "";

  test.beforeAll(async () => {
    const localEnv = loadEnvLocal();
    const url =
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      localEnv.NEXT_PUBLIC_SUPABASE_URL ||
      localEnv.SUPABASE_URL;
    const serviceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || localEnv.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceKey) {
      throw new Error("Missing Supabase env vars for portal Playwright test.");
    }

    serviceClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    await serviceClient.from("organisations").insert({
      id: createdOrgId,
      name: `Fictional Playwright Commons ${runId}`,
      country: "Canada",
      timezone: "America/Toronto",
      services: ["grants"],
      status: "active",
    });

    adminEmail = `e2e-admin-${runId}@tolione-test.invalid`;
    adminPassword = `TGS!${randomBytes(16).toString("hex")}a1`;
    const adminRes = await serviceClient.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
    });
    if (adminRes.error || !adminRes.data.user) {
      throw new Error(`Failed creating E2E admin: ${adminRes.error?.message}`);
    }
    createdUserIds.push(adminRes.data.user.id);
    await serviceClient.from("profiles").insert({
      id: adminRes.data.user.id,
      email: adminEmail,
      full_name: "Fictional E2E Admin",
      role: "admin",
      timezone: "UTC",
      is_active: true,
    });

    clientEmail = `e2e-client-${runId}@tolione-test.invalid`;
    clientPassword = `TGS!${randomBytes(16).toString("hex")}b2`;
    const clientRes = await serviceClient.auth.admin.createUser({
      email: clientEmail,
      password: clientPassword,
      email_confirm: true,
    });
    if (clientRes.error || !clientRes.data.user) {
      throw new Error(`Failed creating E2E client: ${clientRes.error?.message}`);
    }
    createdUserIds.push(clientRes.data.user.id);
    await serviceClient.from("profiles").insert({
      id: clientRes.data.user.id,
      email: clientEmail,
      full_name: "Fictional E2E Client",
      role: "client",
      timezone: "America/Toronto",
      is_active: true,
    });
    await serviceClient.from("memberships").insert({
      profile_id: clientRes.data.user.id,
      organisation_id: createdOrgId,
      is_active: true,
    });
  });

  test.afterAll(async () => {
    if (!serviceClient) return;
    const { error: orgErr } = await serviceClient
      .from("organisations")
      .delete()
      .eq("id", createdOrgId);
    if (orgErr) {
      throw new Error(`Failed deleting E2E org: ${orgErr.message}`);
    }
    for (const userId of createdUserIds) {
      const { error: userErr } = await serviceClient.auth.admin.deleteUser(userId);
      if (userErr) {
        throw new Error(`Failed deleting E2E user ${userId}: ${userErr.message}`);
      }
    }
  });

  test("redirects unauthenticated /portal and /portal/mfa to /portal/login without public signup links", async ({
    page,
  }) => {
    await page.goto("/portal", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal\/login\?next=%2Fportal/);

    await expect(page.getByText(/public registration is disabled/i)).toBeVisible();
    await expect(
      page.getByRole("link", { name: /sign up|register|create account/i })
    ).toHaveCount(0);

    await page.goto("/portal/mfa", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal\/login\?next=%2Fportal%2Fmfa/);

    await page.goto("/", { waitUntil: "networkidle" });
    const portalFooterLink = page
      .locator("footer")
      .getByRole("link", { name: /^portal sign in$/i });
    await expect(portalFooterLink).toBeVisible();
    await portalFooterLink.click();
    await expect(page).toHaveURL(/\/portal\/login$/);
  });

  test("routes unverified Admin to mandatory TOTP MFA gate and blocks bypassing /portal", async ({
    page,
  }) => {
    await page.goto("/portal/login", { waitUntil: "networkidle" });
    await page.getByLabel(/work email/i).fill(adminEmail);
    await page.getByLabel(/password/i).fill(adminPassword);
    await page.getByRole("button", { name: /^sign in$/i }).click();

    await expect(page).toHaveURL(/\/portal\/mfa/);
    await expect(
      page.getByRole("heading", { name: /enroll two-factor authentication/i })
    ).toBeVisible();
    await expect(page.getByAltText("TOTP authenticator QR code")).toBeVisible();

    // Direct bypass attempt to /portal must redirect right back to /portal/mfa at aal1
    await page.goto("/portal", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal\/mfa/);

    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(axeResults.violations).toEqual([]);

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });

  test("allows invited Client Member into /portal with RLS-scoped org and clean sign-out", async ({
    page,
  }) => {
    await page.goto("/portal/login", { waitUntil: "networkidle" });
    await page.getByLabel(/work email/i).fill(clientEmail);
    await page.getByLabel(/password/i).fill(clientPassword);
    await page.getByRole("button", { name: /^sign in$/i }).click();

    await expect(page).toHaveURL(/\/portal$/);
    await expect(
      page.getByRole("heading", { name: /welcome, fictional e2e client/i })
    ).toBeVisible();
    await expect(page.getByText("Client Member", { exact: true })).toBeVisible();
    await expect(
      page.getByText(`Fictional Playwright Commons ${runId}`)
    ).toBeVisible();

    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(axeResults.violations).toEqual([]);

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });
});

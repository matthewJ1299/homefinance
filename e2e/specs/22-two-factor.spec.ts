import { createRequire } from "node:module";
import type { Page } from "@playwright/test";
import pg from "pg";
import { totpCode, totpStep } from "../../src/lib/access/totp";
import { test, expect } from "../fixtures/test";
import { loginAsMatt, skipWelcomeIfPresent } from "../helpers/auth";
import { E2E, uniqueEmail, uniqueName } from "../helpers/env";

/** The suite's server makes it optional for super-admins; set to 0 on both to test the rule. */
const ADMIN_MUST_USE_IT = process.env.ADMIN_TWO_FACTOR_OPTIONAL === "0";

test.describe.configure({ mode: "serial" });

let db: pg.Client;
test.beforeAll(async () => {
  createRequire(import.meta.url)("@next/env").loadEnvConfig(process.cwd(), true);
  db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
});
test.afterAll(async () => {
  await db.end();
});

async function submitPassword(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function submitCode(page: Page, code: string): Promise<void> {
  await page.getByLabel("Code from your authenticator app").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Returns the secret and recovery codes, leaving the page on the login screen. */
async function setUp(page: Page): Promise<{ secret: string; codes: string[]; step: number }> {
  await page.getByLabel("Your password").fill("not-the-password");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("That isn't your password.")).toBeVisible();
  await page.getByLabel("Your password").fill(E2E.password);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
  const secret = (await page.locator("form .font-mono").innerText()).replace(/\s/g, "");
  const step = totpStep();
  await page.getByLabel("6-digit code from the app").fill(totpCode(secret, step));
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByText("Two-step sign-in is on.")).toBeVisible();
  const codes = await page.getByRole("list", { name: "Recovery codes" }).getByRole("listitem").allInnerTexts();
  expect(codes).toHaveLength(10);
  await page.getByRole("button", { name: "I've saved them" }).click();
  await expect(page).toHaveURL(/\/login/);
  return { secret, codes, step };
}

test("a member opts in, signs in with a code, and is locked out after five bad ones", async ({
  page,
  browser,
}) => {
  test.skip(ADMIN_MUST_USE_IT, "needs a super-admin who can sign in by password alone");
  test.setTimeout(120_000);
  const email = uniqueEmail("twofactor");
  const name = uniqueName("Two Factor");
  await db.query(
    `INSERT INTO users (name, email, password_hash, household_id, setup_wizard_status)
     SELECT $1, $2, password_hash, household_id, 'completed' FROM users WHERE email = $3`,
    [name, email, E2E.sydneyEmail]
  );

  // A second device, signed in before two-step was switched on.
  const other = await (await browser.newContext()).newPage();
  await submitPassword(other, email, E2E.password);
  await expect(other).not.toHaveURL(/\/login/);

  await submitPassword(page, email, E2E.password);
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
  const { secret, codes, step } = await setUp(page);
  expect((await other.request.get("/api/accounts")).status()).toBe(401);

  await submitPassword(page, email, E2E.password);
  await submitCode(page, totpCode(secret, step + 1));
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto("/settings");
  await expect(page.getByText("10 recovery codes left.")).toBeVisible();

  await page.context().clearCookies();
  await submitPassword(page, email, E2E.password);
  await submitCode(page, codes[0].toLowerCase());
  await expect(page).not.toHaveURL(/\/login/);

  await page.context().clearCookies();
  await submitPassword(page, email, E2E.password);
  for (let i = 0; i < 5; i++) {
    await submitCode(page, codes[0]);
    await expect(page.getByText(/That code didn't work/)).toBeVisible();
    await expect(page.getByLabel("Code from your authenticator app")).toHaveValue("");
  }
  await submitCode(page, codes[1]);
  await expect(page.getByText(/Too many failed attempts/)).toBeVisible();

  const admin = await (await browser.newContext()).newPage();
  await loginAsMatt(admin);
  await skipWelcomeIfPresent(admin);
  await admin.goto("/admin/sign-ins");
  const alert = admin.getByRole("main").getByRole("listitem").filter({ hasText: email });
  await expect(alert).toContainText("5 failed attempts");
  await expect(alert).toContainText("someone may know this password");
  await expect(alert).toContainText("New");

  await admin.goto(`/admin/users?search=${encodeURIComponent(email)}`);
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("button", { name: `Manage ${name}` }).click();
  await admin.getByRole("button", { name: "Reset two-step" }).click();
  await admin.locator("dialog[open]").getByRole("button", { name: "Reset", exact: true }).click();
  await expect(admin.getByText(`Two-step sign-in reset for ${name}.`)).toBeVisible();

  await submitPassword(page, email, E2E.password);
  await expect(page).not.toHaveURL(/\/login/);
});

test("a super-admin has to set it up before anything else", async ({ page }) => {
  test.skip(!ADMIN_MUST_USE_IT, "run with ADMIN_TWO_FACTOR_OPTIONAL=0");
  await submitPassword(page, E2E.mattEmail, E2E.password);
  await expect(page).toHaveURL(/\/set-up-two-factor/);
  for (const path of ["/admin/approvals", "/dashboard", "/settings"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/set-up-two-factor/);
  }
  const { secret, step } = await setUp(page);

  await submitPassword(page, E2E.mattEmail, E2E.password);
  await submitCode(page, totpCode(secret, step + 1));
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto("/admin/approvals");
  await expect(page.getByRole("heading", { name: "Approvals" })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByText(/Super-admins have to keep this on/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Turn off" })).toHaveCount(0);
  await db.query("DELETE FROM user_two_factor WHERE user_id = (SELECT id FROM users WHERE email = $1)", [
    E2E.mattEmail,
  ]);
});

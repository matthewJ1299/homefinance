import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { E2E } from "./env";

/**
 * These forms submit through React, so a click that lands before hydration does
 * nothing useful. Best effort, as in `waitForStableUrl`.
 */
async function waitForHydration(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
}

/** Clicks something that runs a server action, and waits for its answer. */
async function clickAndSettle(page: Page, button: Locator): Promise<void> {
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST", { timeout: 20_000 }),
    button.click(),
  ]);
}

export async function openAdminHouses(page: Page): Promise<void> {
  await page.goto("/admin/houses");
  await expect(page.getByRole("heading", { name: "Houses", exact: true })).toBeVisible();
}

export async function openHouseholdByName(page: Page, name: string): Promise<void> {
  await openAdminHouses(page);
  // Loaded by address, not clicked: on a production build the router sometimes
  // drops this navigation, and callers are only here to reach the page.
  const href = await page.getByRole("link", { name, exact: true }).getAttribute("href");
  await page.goto(href!);
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await waitForHydration(page);
}

export async function openSeededHousehold(page: Page): Promise<void> {
  await openHouseholdByName(page, E2E.householdName);
}

export async function setHouseholdFeature(
  page: Page,
  featureKey: string,
  enabled: boolean
): Promise<void> {
  const checkbox = page.locator(`input[name="feature_${featureKey}"]`);
  await expect(checkbox).toBeVisible({ timeout: 15_000 });
  const isChecked = await checkbox.isChecked();
  if (isChecked !== enabled) {
    await checkbox.click();
  }
  await clickAndSettle(page, page.getByRole("button", { name: "Save entitlements" }));
}

/**
 * Ensure every entitlement is on, then return to the app.
 *
 * The gating spec turns features off and restores them best-effort; when that
 * restore fails, every later spec that needs an entitlement fails for a reason
 * that has nothing to do with what it was testing. Specs that depend on a
 * feature ask for it themselves rather than trusting the previous file.
 */
export async function ensureFeaturesEnabled(page: Page): Promise<void> {
  await enableAllSeededFeatures(page);
  await page.goto("/dashboard");
}

/** Turn every catalogue feature back on for the seeded household. */
export async function enableAllSeededFeatures(page: Page): Promise<void> {
  await openSeededHousehold(page);
  const boxes = page.locator('input[name^="feature_"]');
  const count = await boxes.count();
  for (let i = 0; i < count; i++) {
    const box = boxes.nth(i);
    if (!(await box.isChecked())) {
      await box.click();
    }
  }
  await clickAndSettle(page, page.getByRole("button", { name: "Save entitlements" }));
}

export async function approvePendingHousehold(page: Page, householdName: string): Promise<void> {
  await openHouseholdByName(page, householdName);
  await page.getByRole("button", { name: `Approve ${householdName}` }).click();
  await expect(page.getByRole("button", { name: `Suspend ${householdName}` })).toBeVisible();
}

export async function rejectPendingHousehold(page: Page, householdName: string): Promise<void> {
  await openHouseholdByName(page, householdName);
  await page.getByRole("button", { name: `Reject ${householdName}` }).click();
  await page
    .locator("dialog[open]")
    .getByRole("button", { name: "Reject", exact: true })
    .click();
  await expect(page.getByText("This house was turned down.")).toBeVisible();
}

/** Create house + owner with a known password (still must_change_password on first login). */
export async function adminCreateHouseAndOwner(
  page: Page,
  input: {
    householdName: string;
    ownerName: string;
    ownerEmail: string;
    ownerPassword: string;
  }
): Promise<void> {
  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "Users", exact: true })).toBeVisible();
  await waitForHydration(page);

  await page.getByRole("button", { name: "New house and owner" }).click();
  const sheet = page.locator("dialog[open]");
  await sheet.getByLabel("House name").fill(input.householdName);
  await sheet.getByLabel("Owner's name").fill(input.ownerName);
  await sheet.getByLabel("Owner's email").fill(input.ownerEmail);
  await sheet.getByLabel("Password (optional)").fill(input.ownerPassword);
  await sheet.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText(input.ownerEmail)).toBeVisible({ timeout: 20_000 });
}

export async function openManageUser(page: Page, userName: string): Promise<Locator> {
  await page.getByRole("button", { name: `Manage ${userName}` }).click();
  const sheet = page.getByRole("dialog", { name: `Manage ${userName}` });
  await expect(sheet).toBeVisible();
  return sheet;
}

export async function adminResetPasswordAndCapture(
  page: Page,
  userName: string
): Promise<string> {
  await page.goto("/admin/users");
  await waitForHydration(page);
  const sheet = await openManageUser(page, userName);
  await sheet.getByRole("button", { name: "Reset password" }).click();
  const confirm = page.locator("dialog[open]").filter({ hasText: /Reset password for/i });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Reset password" }).click();
  const result = page.locator("dialog[open]").filter({ has: page.locator(".font-mono") });
  await expect(result).toBeVisible();
  const temp = (await result.locator(".font-mono").innerText()).trim();
  expect(temp.length).toBeGreaterThan(8);
  await result.getByRole("button", { name: "Close" }).click();
  return temp;
}

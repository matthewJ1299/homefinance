import type { Page } from "@playwright/test";
import { test, expect } from "../fixtures/test";
import { loginAs, loginAsMatt, skipWelcomeIfPresent } from "../helpers/auth";
import { openHouseholdByName, openManageUser } from "../helpers/admin";
import { uniqueEmail, uniqueName } from "../helpers/env";

const PASSWORD = "LifecyclePass1!";

async function fillAccount(page: Page, name: string, email: string): Promise<void> {
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
}

const apiStatus = async (page: Page) => (await page.request.get("/api/accounts")).status();

/**
 * One story across three signed-in people, because each step depends on what the
 * previous person did: register, approve, invite, join, approve, suspend, reinstate.
 */
test("a house from registration to suspension and back", async ({ browser }) => {
  test.setTimeout(180_000);
  const house = uniqueName("Lifecycle House");
  const ownerName = uniqueName("Lifecycle Owner");
  const joinerName = uniqueName("Lifecycle Joiner");
  const ownerEmail = uniqueEmail("life.owner");
  const joinerEmail = uniqueEmail("life.joiner");

  const [admin, owner, joiner] = await Promise.all(
    [0, 1, 2].map(async () => (await browser.newContext()).newPage())
  );

  await owner.goto("/register");
  await owner.getByLabel("Household name").fill(house);
  await fillAccount(owner, ownerName, ownerEmail);
  await owner.getByRole("button", { name: "Register" }).click();
  await expect(owner).toHaveURL(/\/pending-approval/);
  expect(await apiStatus(owner)).toBe(401);

  await loginAsMatt(admin);
  await skipWelcomeIfPresent(admin);
  await admin.goto("/admin");
  await expect(admin).toHaveURL(/\/admin\/approvals/);
  await expect(admin.getByText(ownerEmail)).toBeVisible();
  await admin.getByRole("button", { name: `Approve ${house}` }).click();
  await expect(admin.getByText(`Approved ${house}.`)).toBeVisible();

  await owner.getByRole("button", { name: "Check again" }).click();
  await expect(owner).not.toHaveURL(/\/pending-approval/);
  expect(await apiStatus(owner)).toBe(200);
  await skipWelcomeIfPresent(owner);

  await owner.goto("/settings?section=house");
  await owner.getByRole("button", { name: "Invite someone" }).click();
  await owner.getByRole("button", { name: "Make a link" }).click();
  const link = await owner.getByLabel("Invite link", { exact: true }).inputValue();

  await joiner.goto(link);
  await expect(joiner.getByRole("heading", { name: `Join ${house}` })).toBeVisible();
  await fillAccount(joiner, joinerName, joinerEmail);
  await joiner.getByRole("button", { name: "Join" }).click();
  await expect(joiner).toHaveURL(/\/pending-approval/);
  expect(await apiStatus(joiner)).toBe(401);

  await owner.reload();
  await expect(owner.getByRole("heading", { name: "Waiting for approval" })).toBeVisible();
  await expect(owner.getByText(joinerName)).toBeVisible();

  await admin.goto("/admin/approvals");
  await expect(admin.getByText(joinerEmail)).toBeVisible();
  await admin.getByRole("button", { name: `Approve ${joinerName}` }).click();
  await expect(admin.getByText(`Approved ${joinerName}.`)).toBeVisible();

  await joiner.getByRole("button", { name: "Check again" }).click();
  await expect(joiner).not.toHaveURL(/\/pending-approval/);
  await expect(joiner.getByText(`You’ve joined ${house}`)).toBeVisible();
  expect(await apiStatus(joiner)).toBe(200);

  // One person shut out, without touching the rest of the house.
  await openHouseholdByName(admin, house);
  const manage = await openManageUser(admin, joinerName);
  await manage.getByRole("button", { name: `Suspend ${joinerName}` }).click();
  await admin.locator("dialog[open]").getByRole("button", { name: "Suspend", exact: true }).click();
  await expect(admin.getByText(`Suspended ${joinerName}.`)).toBeVisible();
  expect(await apiStatus(joiner)).toBe(401);
  expect(await apiStatus(owner)).toBe(200);
  await joiner.goto("/dashboard");
  await expect(joiner.getByRole("heading", { name: "Your account is on hold" })).toBeVisible();

  // Then the whole house, and back.
  await admin.reload();
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("button", { name: `Suspend ${house}` }).click();
  await admin.locator("dialog[open]").getByRole("button", { name: "Suspend", exact: true }).click();
  await expect(admin.getByText(`Suspended ${house}.`)).toBeVisible();
  expect(await apiStatus(owner)).toBe(401);
  await owner.goto("/dashboard");
  await expect(owner.getByRole("heading", { name: "Your house is on hold" })).toBeVisible();

  await admin.getByRole("button", { name: `Reinstate ${house}` }).click();
  await expect(admin.getByText(`Reinstated ${house}.`)).toBeVisible();
  expect(await apiStatus(owner)).toBe(200);
  expect(await apiStatus(joiner)).toBe(401);

  // Signing in ignores the case the address was typed in.
  await owner.context().clearCookies();
  await loginAs(owner, ownerEmail.toUpperCase(), PASSWORD);
  await expect(owner).toHaveURL(/\/(welcome|dashboard)/);
});

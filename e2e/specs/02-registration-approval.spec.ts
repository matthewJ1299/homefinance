import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import pg from "pg";
import { test, expect } from "../fixtures/test";
import { loginAs, loginAsMatt, signOut, skipWelcomeIfPresent } from "../helpers/auth";
import { approvePendingHousehold, openAdminHouses, rejectPendingHousehold } from "../helpers/admin";
import { E2E, uniqueEmail, uniqueName } from "../helpers/env";

test.describe.configure({ mode: "serial" });

test.describe("Registration + approval", () => {
  const householdName = uniqueName("Reg House");
  const ownerName = uniqueName("Reg Owner");
  const ownerEmail = uniqueEmail("reg");
  const password = "RegisterPass1!";

  test("self-register lands on pending-approval", async ({ page }) => {
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Create your household" })).toBeVisible();
    await page.getByLabel("Household name").fill(householdName);
    await page.getByLabel("Your name").fill(ownerName);
    await page.getByLabel("Email").fill(ownerEmail);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password").fill(password);
    await page.getByRole("button", { name: "Register" }).click();
    await expect(page).toHaveURL(/\/pending-approval/, { timeout: 30_000 });
    await expect(
      page.getByRole("heading", { name: "Your house is waiting for approval" })
    ).toBeVisible();
  });

  test("pending user cannot open dashboard", async ({ page }) => {
    await loginAs(page, ownerEmail, password);
    await expect(page).toHaveURL(/\/pending-approval/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/pending-approval/);
  });

  test("checking again while still waiting says so", async ({ page }) => {
    await loginAs(page, ownerEmail, password);
    await page.getByRole("button", { name: "Check again" }).click();
    await expect(page.getByText("Nothing has changed yet.")).toBeVisible();
    await expect(page).toHaveURL(/\/pending-approval/);
  });

  test("super-admin sees pending house and can approve", async ({ page }) => {
    await loginAsMatt(page);
    await skipWelcomeIfPresent(page);
    await openAdminHouses(page);
    await expect(page.getByRole("link", { name: householdName })).toBeVisible();
    await approvePendingHousehold(page, householdName);
  });

  test("approved user can enter app (welcome or home)", async ({ page }) => {
    await loginAs(page, ownerEmail, password);
    await expect(page).not.toHaveURL(/\/pending-approval/);
    await expect(page).toHaveURL(/\/(welcome|dashboard)/);
  });
});

test.describe("Registration reject path", () => {
  const householdName = uniqueName("Reject House");
  const ownerEmail = uniqueEmail("reject");
  const password = "RejectPass12!";

  test("reject leaves household blocked", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Household name").fill(householdName);
    await page.getByLabel("Your name").fill(uniqueName("Reject Owner"));
    await page.getByLabel("Email").fill(ownerEmail);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password").fill(password);
    await page.getByRole("button", { name: "Register" }).click();
    await expect(page).toHaveURL(/\/pending-approval/);
    await signOut(page);

    await loginAsMatt(page);
    await skipWelcomeIfPresent(page);
    await rejectPendingHousehold(page, householdName);
    await signOut(page);

    await loginAs(page, ownerEmail, password);
    await expect(page).toHaveURL(/\/pending-approval/);
    await expect(page.getByRole("heading", { name: "Your house wasn't approved" })).toBeVisible();
  });
});

test.describe("Joining by invite", () => {
  const joinerEmail = uniqueEmail("joiner");
  const password = "JoinerPass12!";
  const token = randomBytes(32).toString("base64url");
  let db: pg.Client;

  test.beforeAll(async () => {
    createRequire(import.meta.url)("@next/env").loadEnvConfig(process.cwd(), true);
    db = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    await db.query(
      `INSERT INTO household_invites (household_id, token_hash, email, expires_at)
       SELECT id, $1, $2, NOW() + INTERVAL '1 day' FROM households WHERE name = $3`,
      [createHash("sha256").update(token).digest("hex"), joinerEmail, E2E.householdName]
    );
  });

  test.afterAll(async () => {
    await db.query("DELETE FROM household_invites WHERE email = $1", [joinerEmail]);
    await db.query("DELETE FROM users WHERE email = $1", [joinerEmail]);
    await db.end();
  });

  test("a bad invite says so and offers a new house", async ({ page }) => {
    await page.goto("/register?invite=not-a-real-token");
    await expect(
      page.getByRole("heading", { name: "This invite doesn't work any more" })
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveCount(0);
    await page.getByRole("link", { name: "Set up a new house" }).click();
    await expect(page.getByLabel("Household name")).toBeVisible();
  });

  test("an invited person joins and waits for approval", async ({ page }) => {
    await page.goto(`/register?invite=${token}`);
    await expect(page.getByRole("heading", { name: `Join ${E2E.householdName}` })).toBeVisible();
    await expect(page.getByLabel("Household name")).toHaveCount(0);
    await expect(page.getByLabel("Email")).toHaveValue(joinerEmail);
    await expect(page.getByLabel("Email")).not.toBeEditable();
    await page.getByLabel("Your name").fill("Joiner");
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password").fill(password);
    await page.getByRole("button", { name: "Join" }).click();
    await expect(page).toHaveURL(/\/pending-approval/, { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "You're waiting to be let in" })).toBeVisible();
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/pending-approval/);
  });

  test("the same link does not work twice", async ({ page }) => {
    await page.goto(`/register?invite=${token}`);
    await expect(
      page.getByRole("heading", { name: "This invite doesn't work any more" })
    ).toBeVisible();
  });

  test("check again lets them in once approved", async ({ page }) => {
    await loginAs(page, joinerEmail, password);
    await expect(page).toHaveURL(/\/pending-approval/);
    await db.query("UPDATE users SET account_status = 'active' WHERE email = $1", [joinerEmail]);
    await page.getByRole("button", { name: "Check again" }).click();
    await expect(page).not.toHaveURL(/\/pending-approval/);
  });
});

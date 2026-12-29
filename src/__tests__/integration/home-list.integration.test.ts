/** Which list Home shows. Requires DATABASE_URL and `npm run db:push`. */
import { describe, expect, it } from "vitest";
import { getSharedListRepository } from "@/lib/repositories";
import { runWithRequestContext } from "@/lib/db/request-context";
import { withHouseholdFixture } from "./helpers/fixture";

const HAS_DB = Boolean(process.env.DATABASE_URL);

describe.runIf(HAS_DB)("the list on Home", () => {
  it("is the oldest until each person chooses, and again once their choice is deleted", async () => {
    await withHouseholdFixture({ memberCount: 2 }, async ({ householdId, users }) => {
      const { run } = await import("@/lib/db");
      const lists = getSharedListRepository();
      const as = <T>(i: number, fn: () => Promise<T>) =>
        runWithRequestContext(
          { householdId, userId: String(users[i].id), userName: users[i].name },
          fn
        );
      const onHome = (i: number) => as(i, async () => (await lists.findForHome())?.name ?? null);

      expect(await onHome(0)).toBeNull();

      const newer = await as(0, () => lists.create({ name: "Newer" }));
      const oldest = await as(0, () => lists.create({ name: "Oldest" }));
      const secret = await as(0, () => lists.create({ name: "Secret", visibility: "personal" }));
      // Age decides, not the order of the ids.
      await run("UPDATE shared_lists SET created_at = '2020-01-02' WHERE id = ?", [oldest.id]);
      await run("UPDATE shared_lists SET created_at = '2020-01-01' WHERE id = ?", [secret.id]);

      expect(await onHome(0)).toBe("Secret");
      expect(await onHome(1)).toBe("Oldest");

      await as(1, () => lists.setForHome(newer.id));
      expect(await onHome(1)).toBe("Newer");
      expect(await onHome(0)).toBe("Secret");

      await as(1, () => lists.setForHome(secret.id));
      expect(await onHome(1)).toBe("Newer");

      await as(0, () => lists.delete(newer.id));
      expect(await onHome(1)).toBe("Oldest");

      await run("DELETE FROM shared_lists WHERE household_id = ?", [householdId]);
    });
  });
});

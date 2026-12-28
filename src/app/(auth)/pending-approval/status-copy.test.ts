import { describe, expect, it } from "vitest";
import { statusCopy, type BlockedStatus } from "./status-copy";

const STATUSES: BlockedStatus[] = ["pending", "rejected", "suspended"];

describe("statusCopy", () => {
  it("says something different for each status, for a house and for a person", () => {
    const titles = STATUSES.flatMap((s) => [statusCopy(s, false).title, statusCopy(s, true).title]);
    expect(new Set(titles).size).toBe(6);
  });

  it("talks about the house or the account, whichever is blocked", () => {
    expect(statusCopy("rejected", false).title).toBe("Your house wasn't approved");
    expect(statusCopy("rejected", true).title).toBe("Your account wasn't approved");
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  join: vi.fn(),
  newHouse: vi.fn(),
  notify: vi.fn(),
  after: vi.fn(),
  forwardedFor: "127.0.0.1",
}));

vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": mocks.forwardedFor }),
}));
vi.mock("@/lib/services/registration.service", () => ({
  RegistrationService: class {
    joinByInvite = mocks.join;
    registerPendingHousehold = mocks.newHouse;
    notifySuperAdmins = mocks.notify;
  },
}));

import { registerAction } from "./register.actions";

function form(extra: Record<string, string> = {}): FormData {
  const data = new FormData();
  const fields = {
    householdName: "Us",
    name: "Ana",
    email: "ana@example.com",
    password: "correct horse",
    confirmPassword: "correct horse",
    ...extra,
  };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const registration = { personName: "Ana", householdName: "Us", kind: "new_house" };

describe("registerAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.forwardedFor = "127.0.0.1";
    mocks.newHouse.mockResolvedValue({ success: true, registration });
    mocks.join.mockResolvedValue({ success: false, error: "bad invite" });
  });

  it.each(["", "nonsense"])("never makes a new house from a bad invite (%j)", async (invite) => {
    expect(await registerAction(form({ invite }))).toEqual({ success: false, error: "bad invite" });
    expect(mocks.newHouse).not.toHaveBeenCalled();
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it("tells admins only after the response", async () => {
    expect(await registerAction(form())).toEqual({ success: true });
    expect(mocks.notify).not.toHaveBeenCalled();
    mocks.after.mock.calls[0]![0]();
    expect(mocks.notify).toHaveBeenCalledWith(registration);
  });

  it("refuses a filled honeypot", async () => {
    expect((await registerAction(form({ website: "http://spam" }))).success).toBe(false);
    expect(mocks.newHouse).not.toHaveBeenCalled();
  });

  it("limits successes per address, whatever the caller claims, and ignores failures", async () => {
    mocks.newHouse.mockResolvedValueOnce({ success: false, error: "no" });
    mocks.newHouse.mockRejectedValueOnce(new Error('relation "users" does not exist'));
    const results = [];
    for (let i = 0; i < 8; i++) {
      mocks.forwardedFor = `10.0.0.${i}, 203.0.113.50`;
      results.push(await registerAction(form()));
    }
    expect(results.map((r) => r.success)).toEqual([
      false, false, true, true, true, true, true, false,
    ]);
    expect(JSON.stringify(results[1])).not.toContain("relation");
    expect(JSON.stringify(results[7])).toContain("Too many accounts");
  });
});

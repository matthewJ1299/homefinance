import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SignInService } from "./sign-in.service";

const caller = { email: "a@x.test", ip: "1.2.3.4", userAgent: "test" };
const passwordHash = bcrypt.hashSync("right-password", 4);
const user = { id: 1, email: "a@x.test", name: "A", passwordHash, householdId: 2, isSuperAdmin: false };

const attempt = {
  succeeded: vi.fn(async () => {}),
  codeNeeded: vi.fn(async () => {}),
  failed: vi.fn(async () => {}),
};

function service(over: { locked?: boolean; exists?: boolean; enabled?: boolean; codeOk?: boolean } = {}) {
  const users = { findByEmailForAuth: vi.fn(async () => (over.exists === false ? null : user)) };
  const twoFactor = {
    isEnabled: vi.fn(async () => over.enabled ?? false),
    verify: vi.fn(async () => over.codeOk ?? false),
  };
  const guard = { begin: vi.fn(async () => (over.locked ? null : attempt)) };
  return { users, twoFactor, sut: new SignInService(users, guard, twoFactor) };
}

beforeEach(() => vi.clearAllMocks());

describe("SignInService", () => {
  it("signs in with a password alone when two-step is off", async () => {
    const result = await service().sut.signIn(caller, "right-password", "");
    expect(result).toEqual({ status: "ok", user, usedTwoFactor: false });
    expect(attempt.succeeded).toHaveBeenCalledOnce();
  });

  it("never looks at the password while locked, even the right one", async () => {
    const { sut, users } = service({ locked: true });
    expect(await sut.signIn(caller, "right-password", "")).toEqual({ status: "locked" });
    expect(users.findByEmailForAuth).not.toHaveBeenCalled();
  });

  it("answers the same for a wrong password and an unknown email", async () => {
    const wrong = await service().sut.signIn(caller, "nope", "");
    const unknown = await service({ exists: false }).sut.signIn(caller, "nope", "");
    expect(wrong).toEqual({ status: "wrong_password" });
    expect(unknown).toEqual(wrong);
    expect(attempt.failed).toHaveBeenCalledTimes(2);
  });

  it("says a code is needed only once the password is right", async () => {
    expect(await service({ enabled: true }).sut.signIn(caller, "nope", "123456")).toEqual({
      status: "wrong_password",
    });
    expect(await service({ enabled: true }).sut.signIn(caller, "right-password", " ")).toEqual({
      status: "code_needed",
    });
    expect(attempt.codeNeeded).toHaveBeenCalledOnce();
    expect(attempt.succeeded).not.toHaveBeenCalled();
  });

  it("counts a wrong code as a failure and accepts a right one", async () => {
    expect(await service({ enabled: true }).sut.signIn(caller, "right-password", "000000")).toEqual({
      status: "wrong_code",
    });
    expect(attempt.failed).toHaveBeenCalledWith("code");
    expect(
      await service({ enabled: true, codeOk: true }).sut.signIn(caller, "right-password", "123456")
    ).toMatchObject({ status: "ok", usedTwoFactor: true });
  });
});

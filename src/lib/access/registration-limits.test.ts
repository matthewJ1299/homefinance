import { describe, expect, it } from "vitest";
import { SuccessLimiter, clientIpFromForwardedFor } from "./registration-limits";

describe("SuccessLimiter", () => {
  it("stops at the limit, per key", () => {
    const limiter = new SuccessLimiter(2, 1000, () => 0);
    expect(limiter.take("a")).not.toBeNull();
    expect(limiter.take("a")).not.toBeNull();
    expect(limiter.take("a")).toBeNull();
    expect(limiter.take("b")).not.toBeNull();
  });

  it("does not count an attempt whose slot was given back", () => {
    const limiter = new SuccessLimiter(1, 1000, () => 0);
    const giveBack = limiter.take("a")!;
    expect(limiter.take("a")).toBeNull();
    giveBack();
    giveBack();
    expect(limiter.take("a")).not.toBeNull();
    expect(limiter.take("a")).toBeNull();
  });

  it("frees slots one by one as they age out", () => {
    let now = 0;
    const limiter = new SuccessLimiter(2, 1000, () => now);
    limiter.take("a");
    now = 600;
    limiter.take("a");
    now = 1000;
    expect(limiter.take("a")).not.toBeNull();
    expect(limiter.take("a")).toBeNull();
  });
});

describe("clientIpFromForwardedFor", () => {
  it("uses the last entry, which the caller cannot forge", () => {
    expect(clientIpFromForwardedFor("1.2.3.4, 127.0.0.1, 203.0.113.9")).toBe("203.0.113.9");
  });

  it("does not limit a direct local connection", () => {
    for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1"]) {
      expect(clientIpFromForwardedFor(ip)).toBeNull();
    }
  });

  it("still limits when the address is missing or odd", () => {
    expect(clientIpFromForwardedFor(null)).toBe("unknown");
    expect(clientIpFromForwardedFor("")).toBe("unknown");
    expect(clientIpFromForwardedFor("127.evil")).toBe("127.evil");
  });
});

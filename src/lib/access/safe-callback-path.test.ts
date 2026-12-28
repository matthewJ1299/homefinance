import { describe, expect, it } from "vitest";
import { safeCallbackPath } from "./safe-callback-path";

describe("safeCallbackPath", () => {
  it.each(["/dashboard", "/expenses?month=2026-01#top", "/admin/houses/3", "/a?next=https://b.com"])(
    "keeps %s",
    (path) => expect(safeCallbackPath(path)).toBe(path)
  );

  it.each([
    null,
    "",
    "dashboard",
    "//evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "/\t/evil.com",
    "/\n\\evil.com",
    "/.//evil.com",
    "/x/..//evil.com",
    "https://evil.com",
    "javascript:alert(1)",
    " //evil.com",
    "http://app.invalid/x",
  ])("falls back for %j", (value) => expect(safeCallbackPath(value)).toBe("/dashboard"));
});

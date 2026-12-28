import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: vi.fn() }));
vi.mock("@/lib/actions/shared-list.actions", () => ({ createListItem: vi.fn() }));

const { parseItem } = await import("./add-item-form");

describe("parseItem", () => {
  it.each([
    ["Milk", "Milk", 1],
    ["  Milk 2L ", "Milk 2L", 1],
    ["Milk x 2", "Milk", 2],
    ["Avocados x4", "Avocados", 4],
    ["2 x milk", "milk", 2],
    ["7up", "7up", 1],
    ["Box", "Box", 1],
    ["Milk x 0", "Milk", 1],
  ])("%j", (text, label, quantity) => expect(parseItem(text)).toEqual({ label, quantity }));

  it("ignores an empty line", () => expect(parseItem("   ")).toBeNull());
});

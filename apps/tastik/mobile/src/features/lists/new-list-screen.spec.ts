import type { Lists } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { newListScreen } from "./new-list-screen.ts";

const lapsed = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-04T10:00:00.000Z" };
const packing: Lists = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Packing",
    kind: "simple",
    icon: "list",
    color: "stone",
    hideCheckboxes: false,
    showTotal: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    role: "owner",
    shared: false,
    itemCount: 0,
    doneCount: 0,
  },
];

describe("what New list opens", () => {
  const shared = packing.map((list) => ({ ...list, role: "editor" as const }));
  const invited = { subscription: lapsed, v4ActiveLists: null, lists: shared };

  test.each([
    ["someone invited, with no plan and no list of their own, starts the first run", invited, true],
    ["so does someone whose shared list is gone", { ...invited, lists: [] }, true],
    ["a subscriber gets the form", { ...invited, subscription: active }, false],
    ["someone with a list of their own gets the form", { ...invited, lists: packing }, false],
    [
      "someone with the old free lists gets the form",
      { ...invited, v4ActiveLists: { listIds: [] } },
      false,
    ],
    [
      "a failed check gets the form",
      { subscription: undefined, v4ActiveLists: undefined, lists: undefined },
      false,
    ],
  ])("%s", (_who, facts, firstRun) => {
    expect(newListScreen(facts)).toBe(firstRun ? "/first-list" : "/new-list");
  });
});

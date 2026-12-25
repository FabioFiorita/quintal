import { createLocalTastikClient } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { newListScreen } from "./new-list-screen.ts";

const lapsed = { active: false, expiresAt: null };
const active = { active: true, expiresAt: "2027-01-04T10:00:00.000Z" };
const packing = await createLocalTastikClient({
  lists: [{ name: "Packing", kind: "simple" }],
}).listLists();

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

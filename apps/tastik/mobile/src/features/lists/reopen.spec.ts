import { newAccountPreferences, newListDefaults, type List } from "@tastik/contracts";
import { expect, test } from "vitest";
import { launchReopener } from "./reopen.ts";

const list = (id: string): List => ({
  id,
  name: id,
  kind: "simple",
  ...newListDefaults,
  showTotal: false,
  role: "owner",
  shared: false,
  itemCount: 0,
  doneCount: 0,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
});
const first = "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e01";
const gone = "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e02";

test("stays on Your lists when the last list is gone or there is none", () => {
  const lost = { ...newAccountPreferences, lastListId: gone };
  expect(launchReopener()([list(first)], lost)).toBe(undefined);
  expect(launchReopener()([list(first)], newAccountPreferences)).toBe(undefined);
});

test("reopens once per launch, so going back to Your lists stays there", () => {
  const reopen = launchReopener();
  const preferences = { ...newAccountPreferences, lastListId: first };
  expect(reopen([list(first)], preferences)).toBe(first);
  expect(reopen([list(first)], preferences)).toBe(undefined);
});

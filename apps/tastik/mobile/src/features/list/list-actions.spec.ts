import type { Item } from "@tastik/contracts";
import { expect, test } from "vitest";
import { listActions, stillSelected, toggled } from "./list-actions.ts";

const base = {
  listId: "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e02",
  notes: "",
  url: null,
  tagId: null,
  addedBy: null,
  version: 1,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};
const open: Item = {
  ...base,
  id: "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e11",
  name: "Open",
  kind: "simple",
  done: false,
};
const ticked: Item = {
  ...base,
  id: "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e12",
  name: "Ticked",
  kind: "simple",
  done: true,
};
const doneCard: Item = {
  ...base,
  id: "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e13",
  name: "Card",
  kind: "kanban",
  stage: "done",
};
const amount: Item = {
  ...base,
  id: "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e14",
  name: "Rent",
  kind: "calculator",
  done: false,
  amount: -900,
};

test("offers completing all only while something is open", () => {
  expect(listActions([open])).toEqual(["completeAll"]);
  expect(listActions([ticked])).toEqual(["reopenAll", "deleteCompleted"]);
});

test("counts a Done kanban card as completed", () => {
  expect(listActions([doneCard])).toEqual(["reopenAll", "deleteCompleted"]);
});

test("offers reversing signs only when the list has an amount", () => {
  expect(listActions([open, amount])).toEqual(["completeAll", "reverseSigns"]);
  expect(listActions([])).toEqual([]);
});

test("toggles an item in and out of the selection", () => {
  const once = toggled(new Set(), open.id);
  expect([...once]).toEqual([open.id]);
  expect([...toggled(once, open.id)]).toEqual([]);
});

test("acts only on selected items that are still in the list", () => {
  expect(
    stillSelected(new Set([open.id, "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e99"]), [open, ticked]),
  ).toEqual([open.id]);
});

import type { ListDetail } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { listChangesFrom, listDraft, newListFrom, showsTotal } from "./list-draft.ts";

const costs: ListDetail = {
  id: "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e02",
  name: "Trip costs",
  kind: "calculator",
  icon: "plane",
  color: "amber",
  hideCheckboxes: false,
  showTotal: true,
  role: "owner",
  shared: false,
  itemCount: 0,
  doneCount: 0,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  tags: [],
  items: [],
  attachments: [],
  members: [],
  preferences: { showCompleted: true, itemSort: { by: "manual", ascending: true } },
};

describe("what a list's form sends", () => {
  test("a new list, with only the settings its kind has", () => {
    const draft = { ...listDraft(), name: " Trip ", hideCheckboxes: true, showTotal: false };
    expect(newListFrom({ ...draft, kind: "kanban" }).data).toEqual({
      name: "Trip",
      kind: "kanban",
      icon: "list",
      color: "stone",
    });
    expect(newListFrom({ ...draft, kind: "multi" }).data).toMatchObject({
      hideCheckboxes: true,
      showTotal: false,
    });
    expect(newListFrom({ ...draft, name: " " }).success).toBe(false);
  });

  test("a new calculator list shows its total until the person says otherwise", () => {
    const draft = { ...listDraft(), kind: "calculator" as const };
    expect(showsTotal(draft)).toBe(true);
    expect(showsTotal({ ...draft, showTotal: false })).toBe(false);
  });

  test("only what changed in a list that exists", () => {
    const changes = (list: ListDetail, typed: Partial<ReturnType<typeof listDraft>>) =>
      listChangesFrom(list, { ...listDraft(list), ...typed }).data;
    expect(changes(costs, {})).toEqual({});
    expect(changes(costs, { color: "sky" })).toEqual({ color: "sky" });
    const plain: ListDetail = { ...costs, kind: "simple", showTotal: false };
    expect(changes(plain, { kind: "calculator" })).toEqual({ kind: "calculator", showTotal: true });
    expect(changes(plain, { kind: "multi" })).toEqual({ kind: "multi" });
  });

  test("a total chosen before the list became simple stays chosen", () => {
    const simpleNow: ListDetail = { ...costs, kind: "simple" };
    const renamed = { ...listDraft(simpleNow), name: "Costs" };
    expect(listChangesFrom(simpleNow, renamed).data).toEqual({ name: "Costs" });
  });
});

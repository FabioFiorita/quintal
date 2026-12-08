import { describe, expect, it } from "vitest";
import { translator } from "@tastik/i18n";
import { choiceKinds, examples as seeds, listChoices } from "./examples.ts";
import {
  addItem,
  advance,
  arrange,
  columns,
  check,
  count,
  listTypes,
  openList,
  progress,
  total,
} from "./list.ts";

const examples = seeds(translator("en"));

describe("the lists people can try", () => {
  it("opens every kind of list from one of the chips, in both languages", () => {
    expect(listChoices.map((choice) => choiceKinds[choice]).sort()).toEqual([...listTypes].sort());
    for (const locale of ["en", "pt-BR"] as const) {
      for (const choice of listChoices) {
        const list = openList(choiceKinds[choice], seeds(translator(locale))[choice]);
        expect(list.items.length).toBeGreaterThan(2);
      }
    }
  });

  it("keeps every kind of item in the trip, the multi example", () => {
    const kinds = new Set(openList("multi", examples.trip).items.map((entry) => entry.type));
    expect([...kinds].sort()).toEqual(["calculator", "kanban", "simple", "stepper"]);
  });

  it("counts a ticked item as done and leaves the others", () => {
    const list = openList("simple", examples.groceries);
    const before = progress(list);
    const target = list.items.find((entry) => entry.type === "simple" && !entry.done);
    if (target === undefined) throw new Error("The example needs an unticked item.");
    expect(progress(check(list, target.id, true))).toEqual({
      done: before.done + 1,
      total: before.total,
    });
  });

  it("never counts a stepper below zero", () => {
    const list = openList("stepper", examples.household);
    const first = list.items[0];
    if (first?.type !== "stepper") throw new Error("The example starts with a stepper.");
    const lowered = count(list, first.id, -3).items[0];
    expect(lowered?.type === "stepper" && lowered.value).toBe(0);
  });

  it("totals amounts, refunds included", () => {
    const list = openList("calculator", {
      name: "Trip",
      note: "",
      total: true,
      items: [
        { type: "calculator", name: "Flat", value: 420 },
        { type: "calculator", name: "Refund", value: -24 },
        { type: "calculator", name: "Train", value: 36.8 },
      ],
    });
    expect(total(list)).toBeCloseTo(432.8);
  });

  it("adds a new item of the list's own kind, and a simple one to a multi list", () => {
    const stepper = addItem(openList("stepper", examples.household), "  Limes ");
    expect(stepper.items.at(-1)).toMatchObject({ type: "stepper", name: "Limes", value: 1 });
    const kanban = addItem(openList("kanban", examples.project), "Fix the tap");
    expect(kanban.items.at(-1)).toMatchObject({ type: "kanban", stage: "todo" });
    const multi = addItem(openList("multi", examples.trip), "Labels");
    expect(multi.items.at(-1)).toMatchObject({ type: "simple", done: false });
    expect(addItem(multi, "   ")).toBe(multi);
  });

  it("gives each added item its own id", () => {
    const list = addItem(addItem(openList("simple", examples.groceries), "Hat"), "Hat");
    const ids = list.items.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("moves a card to another column and position, keeping the others in place", () => {
    const list = openList("kanban", examples.project);
    const before = columns(list);
    const card = before.todo[0];
    if (card === undefined) throw new Error("The example needs a card to do.");
    const moved = arrange(list, {
      todo: before.todo.slice(1),
      doing: [card, ...before.doing],
      done: before.done,
    });
    expect(columns(moved)).toEqual({
      todo: before.todo.slice(1),
      doing: [card, ...before.doing],
      done: before.done,
    });
    expect(moved.items).toHaveLength(list.items.length);
  });

  it("moves a kanban row in a multi list to its next stage, wrapping after done", () => {
    const list = openList("multi", examples.trip);
    const row = list.items.find((entry) => entry.type === "kanban");
    if (row?.type !== "kanban") throw new Error("The multi example needs a kanban row.");
    const once = advance(list, row.id).items.find((entry) => entry.id === row.id);
    const thrice = advance(advance(advance(list, row.id), row.id), row.id).items.find(
      (entry) => entry.id === row.id,
    );
    expect(once?.type === "kanban" && once.stage).not.toBe(row.stage);
    expect(thrice?.type === "kanban" && thrice.stage).toBe(row.stage);
  });
});

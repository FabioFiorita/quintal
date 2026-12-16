import { describe, expect, it } from "vitest";
import { listTotal } from "@tastik/contracts";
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
  setAmount,
  openList,
  progress,
  type List,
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
    const kinds = new Set(openList("multi", examples.trip).items.map((entry) => entry.kind));
    expect([...kinds].sort()).toEqual(["calculator", "kanban", "simple", "stepper"]);
  });

  it("counts a ticked item as done and leaves the others", () => {
    const list = openList("simple", examples.groceries);
    const before = progress(list);
    const target = list.items.find((entry) => entry.kind === "simple" && !entry.done);
    if (target === undefined) throw new Error("The example needs an unticked item.");
    expect(progress(check(list, target.id, true))).toEqual({
      done: before.done + 1,
      total: before.total,
    });
  });

  it("never counts a stepper below zero", () => {
    const list = openList("stepper", examples.household);
    const first = list.items[0];
    if (first?.kind !== "stepper") throw new Error("The example starts with a stepper.");
    const lowered = count(list, first.id, -3).items[0];
    expect(lowered?.kind === "stepper" && lowered.value).toBe(0);
  });

  it("totals amounts, refunds included", () => {
    const list = openList("calculator", {
      name: "Trip",
      note: "",
      total: true,
      items: [
        { kind: "calculator", name: "Flat", amount: 420 },
        { kind: "calculator", name: "Refund", amount: -24 },
        { kind: "calculator", name: "Train", amount: 36.8 },
      ],
    });
    expect(listTotal(list.items)).toBeCloseTo(432.8);
  });

  it("includes edited cents only while the item is unticked", () => {
    const list = addItem(openList("calculator", examples.split), "Ice");
    const ice = list.items.at(-1);
    if (!ice) throw new Error("Ice should have been added.");
    const edited = setAmount(list, ice.id, 4.27);
    expect(listTotal(edited.items)).toBeCloseTo(57.77);
    const ticked = check(edited, ice.id, true);
    expect(listTotal(ticked.items)).toBeCloseTo(53.5);
    expect(listTotal(check(ticked, ice.id, false).items)).toBeCloseTo(57.77);
  });

  it("takes a ticked cost off the total, as the app does", () => {
    const list = openList("calculator", examples.split);
    const cost = list.items.find(
      (entry) => entry.kind === "calculator" && !entry.done && entry.amount > 0,
    );
    if (cost?.kind !== "calculator") throw new Error("The example needs an unticked cost.");
    expect(listTotal(check(list, cost.id, true).items)).toBeCloseTo(
      listTotal(list.items) - cost.amount,
    );
  });

  it("adds a new item of the list's own kind, and a simple one to a multi list", () => {
    const stepper = addItem(openList("stepper", examples.household), "  Limes ");
    expect(stepper.items.at(-1)).toMatchObject({ kind: "stepper", name: "Limes", value: 1 });
    const kanban = addItem(openList("kanban", examples.project), "Fix the tap");
    expect(kanban.items.at(-1)).toMatchObject({ kind: "kanban", stage: "todo" });
    const multi = addItem(openList("multi", examples.trip), "Labels");
    expect(multi.items.at(-1)).toMatchObject({ kind: "simple", done: false });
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

  it("moves a kanban row in a multi list on one stage at a time and stops at done", () => {
    const list = openList("multi", {
      name: "Trip",
      note: "",
      items: [{ kind: "kanban", name: "Book the cabin", stage: "todo" }],
    });
    const stageOf = ({ items: [row] }: List) => (row?.kind === "kanban" ? row.stage : undefined);
    const once = advance(list, "multi-0");
    const twice = advance(once, "multi-0");
    const thrice = advance(twice, "multi-0");
    expect([once, twice, thrice].map(stageOf)).toEqual(["doing", "done", "done"]);
  });
});

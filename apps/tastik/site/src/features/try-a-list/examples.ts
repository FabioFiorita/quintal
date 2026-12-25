import type { Translate } from "@tastik/i18n";
import type { ListKind } from "@tastik/contracts";
import type { ListSeed } from "./list.ts";

export const listChoices = ["groceries", "trip", "split", "project", "household"] as const;
export type ListChoice = (typeof listChoices)[number];

export const choiceKinds = {
  groceries: "simple",
  trip: "multi",
  split: "calculator",
  project: "kanban",
  household: "stepper",
} as const satisfies Record<ListChoice, ListKind>;

export function examples(t: Translate): Record<ListChoice, ListSeed> {
  return {
    groceries: {
      name: t("try.groceries.name"),
      note: t("try.groceries.note"),
      items: [
        { kind: "simple", name: t("try.groceries.bread"), done: true },
        { kind: "simple", name: t("try.groceries.milk") },
        { kind: "simple", name: t("try.groceries.bananas") },
        { kind: "simple", name: t("try.groceries.coffee") },
        { kind: "simple", name: t("try.groceries.soap") },
      ],
    },
    trip: {
      name: t("try.trip.name"),
      note: t("try.trip.note"),
      items: [
        { kind: "simple", name: t("try.trip.sunscreen"), done: true },
        { kind: "stepper", name: t("try.trip.towels"), count: 3 },
        { kind: "calculator", name: t("try.trip.tolls"), amount: 46 },
        { kind: "kanban", name: t("try.trip.cabin"), stage: "doing" },
      ],
    },
    split: {
      name: t("try.split.name"),
      note: t("try.split.note"),
      total: true,
      items: [
        { kind: "calculator", name: t("try.split.meat"), amount: 240, done: true },
        { kind: "calculator", name: t("try.split.drinks"), count: 3, amount: 39.5 },
        { kind: "calculator", name: t("try.split.charcoal"), amount: 35 },
        { kind: "calculator", name: t("try.split.paidBack"), amount: -100 },
      ],
    },
    project: {
      name: t("try.project.name"),
      note: t("try.project.note"),
      items: [
        { kind: "kanban", name: t("try.project.menu"), stage: "done" },
        { kind: "kanban", name: t("try.project.photos"), stage: "doing" },
        { kind: "kanban", name: t("try.project.address"), stage: "todo" },
        { kind: "kanban", name: t("try.project.publish"), stage: "todo" },
      ],
    },
    household: {
      name: t("try.household.name"),
      note: t("try.household.note"),
      items: [
        { kind: "stepper", name: t("try.household.paper"), count: 8, step: 4 },
        { kind: "stepper", name: t("try.household.soap"), count: 2 },
        { kind: "stepper", name: t("try.household.bulbs"), count: 3 },
        { kind: "stepper", name: t("try.household.filters"), count: 1, done: true },
      ],
    },
  };
}

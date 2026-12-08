import type { Translate } from "@tastik/i18n";
import type { ListSeed, ListType } from "./list.ts";

export const listChoices = ["groceries", "trip", "split", "project", "household"] as const;
export type ListChoice = (typeof listChoices)[number];

export const choiceKinds = {
  groceries: "simple",
  trip: "multi",
  split: "calculator",
  project: "kanban",
  household: "stepper",
} as const satisfies Record<ListChoice, ListType>;

export function examples(t: Translate): Record<ListChoice, ListSeed> {
  return {
    groceries: {
      name: t("try.groceries.name"),
      note: t("try.groceries.note"),
      items: [
        { type: "simple", name: t("try.groceries.bread"), done: true },
        { type: "simple", name: t("try.groceries.milk") },
        { type: "simple", name: t("try.groceries.bananas") },
        { type: "simple", name: t("try.groceries.coffee") },
        { type: "simple", name: t("try.groceries.soap") },
      ],
    },
    trip: {
      name: t("try.trip.name"),
      note: t("try.trip.note"),
      items: [
        { type: "simple", name: t("try.trip.sunscreen"), done: true },
        { type: "stepper", name: t("try.trip.towels"), value: 3 },
        { type: "calculator", name: t("try.trip.tolls"), value: 46 },
        { type: "kanban", name: t("try.trip.cabin"), stage: "doing" },
      ],
    },
    split: {
      name: t("try.split.name"),
      note: t("try.split.note"),
      total: true,
      items: [
        { type: "calculator", name: t("try.split.meat"), value: 240, done: true },
        { type: "calculator", name: t("try.split.drinks"), value: 118.5 },
        { type: "calculator", name: t("try.split.charcoal"), value: 35 },
        { type: "calculator", name: t("try.split.paidBack"), value: -100 },
      ],
    },
    project: {
      name: t("try.project.name"),
      note: t("try.project.note"),
      items: [
        { type: "kanban", name: t("try.project.menu"), stage: "done" },
        { type: "kanban", name: t("try.project.photos"), stage: "doing" },
        { type: "kanban", name: t("try.project.address"), stage: "todo" },
        { type: "kanban", name: t("try.project.publish"), stage: "todo" },
      ],
    },
    household: {
      name: t("try.household.name"),
      note: t("try.household.note"),
      items: [
        { type: "stepper", name: t("try.household.paper"), value: 8, step: 4 },
        { type: "stepper", name: t("try.household.soap"), value: 2 },
        { type: "stepper", name: t("try.household.bulbs"), value: 3 },
        { type: "stepper", name: t("try.household.filters"), value: 1, done: true },
      ],
    },
  };
}

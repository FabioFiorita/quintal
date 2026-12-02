import type { Translate } from "@tastik/i18n";
import type { ListSeed, ListType } from "./list.ts";

export function examples(t: Translate): Record<ListType, ListSeed> {
  return {
    simple: {
      name: t("example.simple.name"),
      note: t("example.simple.note"),
      items: [
        { type: "simple", name: t("example.simple.passport"), done: true },
        { type: "simple", name: t("example.simple.jacket") },
        { type: "simple", name: t("example.simple.shoes") },
        { type: "simple", name: t("example.simple.charger") },
      ],
    },
    stepper: {
      name: t("example.stepper.name"),
      note: t("example.stepper.note"),
      items: [
        { type: "stepper", name: t("example.stepper.lemons"), value: 6 },
        { type: "stepper", name: t("example.stepper.oatMilk"), value: 2, done: true },
        { type: "stepper", name: t("example.stepper.eggs"), value: 12, step: 6 },
        { type: "stepper", name: t("example.stepper.oil"), value: 1 },
      ],
    },
    calculator: {
      name: t("example.calculator.name"),
      note: t("example.calculator.note"),
      total: true,
      items: [
        { type: "calculator", name: t("example.calculator.flat"), value: 420, done: true },
        { type: "calculator", name: t("example.calculator.train"), value: 36.8 },
        { type: "calculator", name: t("example.calculator.dinner"), value: 88 },
        { type: "calculator", name: t("example.calculator.refund"), value: -24 },
      ],
    },
    kanban: {
      name: t("example.kanban.name"),
      note: t("example.kanban.note"),
      items: [
        { type: "kanban", name: t("example.kanban.sink"), stage: "todo" },
        { type: "kanban", name: t("example.kanban.ceiling"), stage: "todo" },
        { type: "kanban", name: t("example.kanban.plumber"), stage: "doing" },
        { type: "kanban", name: t("example.kanban.tiles"), stage: "done" },
      ],
    },
    multi: {
      name: t("example.multi.name"),
      note: t("example.multi.note"),
      items: [
        { type: "simple", name: t("example.multi.van"), done: true },
        { type: "stepper", name: t("example.multi.boxes"), value: 20, step: 5 },
        { type: "calculator", name: t("example.multi.deposit"), value: 1500 },
        { type: "kanban", name: t("example.multi.books"), stage: "doing" },
      ],
    },
  };
}

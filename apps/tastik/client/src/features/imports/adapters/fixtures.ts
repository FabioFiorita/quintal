import type { V4ImportPayload } from "@tastik/contracts";

export const at = (day: number) => `2024-03-${String(day).padStart(2, "0")}T12:00:00.000Z`;

type V4List = V4ImportPayload["lists"][number];
type V4Item = V4List["items"][number];
type Defaulted = "notes" | "url" | "tag";
type ItemFields = V4Item extends infer Kind
  ? Kind extends V4Item
    ? Omit<Kind, Defaulted | "name" | "createdAt" | "updatedAt"> & Partial<Pick<Kind, Defaulted>>
    : never
  : never;

export function item(name: string, day: number, fields: ItemFields): V4Item {
  return {
    name,
    notes: "",
    url: null,
    tag: null,
    createdAt: at(day),
    updatedAt: at(day),
    ...fields,
  };
}

export function list(
  name: string,
  day: number,
  fields: Pick<V4List, "kind"> & Partial<V4List>,
): V4List {
  return {
    name,
    icon: "list",
    color: "stone",
    hideCheckboxes: false,
    showTotal: false,
    showCompleted: true,
    itemSort: { by: "manual", ascending: true },
    tags: [],
    items: [],
    createdAt: at(day),
    updatedAt: at(day + 1),
    ...fields,
  };
}

export const v4Seed = {
  lists: [
    list("Groceries", 1, {
      kind: "stepper",
      icon: "cart",
      color: "green",
      tags: ["Dairy", "dairy", "Fruit"],
      items: [
        item("Milk", 1, { kind: "stepper", done: false, count: -2, step: 1, tag: "DAIRY" }),
        item("Apples", 2, { kind: "stepper", done: true, count: 3.5, step: 0.5, tag: "Fruit" }),
        item("Bread", 3, { kind: "stepper", done: false, count: -0.5, step: 1, tag: "Bakery" }),
      ],
    }),
    list("Trip costs", 5, {
      kind: "calculator",
      icon: "plane",
      color: "sky",
      hideCheckboxes: true,
      showTotal: true,
      items: [
        item("Hotel", 5, {
          kind: "calculator",
          done: false,
          amount: 420,
          notes: "Two nights",
          url: "https://example.com/booking",
        }),
        item("Refund", 6, { kind: "calculator", done: true, amount: -12 }),
      ],
    }),
    list("Side project", 8, {
      kind: "kanban",
      items: [
        item("Design", 8, { kind: "kanban", stage: "doing" }),
        item("Ship", 9, { kind: "kanban", stage: "todo" }),
      ],
    }),
    list("Weekend", 12, {
      kind: "multi",
      showCompleted: false,
      itemSort: { by: "name", ascending: false },
      tags: ["Bags"],
      items: [
        item("Passport", 12, { kind: "simple", done: true, tag: "bags" }),
        item("Socks", 13, { kind: "stepper", done: false, count: -1, step: 2 }),
        item("Taxi", 14, { kind: "calculator", done: false, amount: 18.5 }),
        item("Visa", 15, { kind: "kanban", stage: "done" }),
      ],
    }),
  ],
} satisfies V4ImportPayload;

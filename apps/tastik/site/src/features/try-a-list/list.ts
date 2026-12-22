import { isDone, stageAfter, stages, type ItemKind, type Stage } from "@tastik/contracts";

export const listTypes = ["simple", "stepper", "calculator", "kanban", "multi"] as const;
export type ListType = (typeof listTypes)[number];

interface Row {
  readonly id: string;
  readonly name: string;
}

export type Item =
  | (Row & { readonly kind: "simple"; readonly done: boolean })
  | (Row & {
      readonly kind: "stepper";
      readonly done: boolean;
      readonly value: number;
      readonly step: number;
    })
  | (Row & {
      readonly kind: "calculator";
      readonly done: boolean;
      readonly count: number;
      readonly amount: number;
    })
  | (Row & { readonly kind: "kanban"; readonly stage: Stage });

type ItemSeed =
  | { readonly kind: "simple"; readonly name: string; readonly done?: boolean }
  | {
      readonly kind: "stepper";
      readonly name: string;
      readonly done?: boolean;
      readonly value: number;
      readonly step?: number;
    }
  | {
      readonly kind: "calculator";
      readonly name: string;
      readonly done?: boolean;
      readonly count?: number;
      readonly amount: number;
    }
  | { readonly kind: "kanban"; readonly name: string; readonly stage: Stage };

export interface ListSeed {
  readonly name: string;
  readonly note: string;
  readonly total?: boolean;
  readonly items: readonly ItemSeed[];
}

export interface List {
  readonly type: ListType;
  readonly name: string;
  readonly note: string;
  readonly total: boolean;
  readonly items: readonly Item[];
  readonly added: number;
}

export type Board = Record<Stage, string[]>;

function item(seed: ItemSeed, id: string): Item {
  switch (seed.kind) {
    case "simple":
      return { id, kind: "simple", name: seed.name, done: seed.done ?? false };
    case "stepper":
      return {
        id,
        kind: "stepper",
        name: seed.name,
        done: seed.done ?? false,
        value: seed.value,
        step: seed.step ?? 1,
      };
    case "calculator":
      return {
        id,
        kind: "calculator",
        name: seed.name,
        done: seed.done ?? false,
        count: seed.count ?? 1,
        amount: seed.amount,
      };
    case "kanban":
      return { id, kind: "kanban", name: seed.name, stage: seed.stage };
  }
}

export function openList(type: ListType, seed: ListSeed): List {
  return {
    type,
    name: seed.name,
    note: seed.note,
    total: seed.total ?? false,
    items: seed.items.map((entry, index) => item(entry, `${type}-${index}`)),
    added: 0,
  };
}

export function progress(list: List) {
  return { done: list.items.filter(isDone).length, total: list.items.length };
}

export function addItem(list: List, name: string): List {
  const trimmed = name.trim();
  if (trimmed === "") return list;
  const kind: ItemKind = list.type === "multi" ? "simple" : list.type;
  const id = `${list.type}-new-${list.added}`;
  const seed: ItemSeed =
    kind === "stepper"
      ? { kind, name: trimmed, value: 1 }
      : kind === "calculator"
        ? { kind, name: trimmed, amount: 0 }
        : kind === "kanban"
          ? { kind, name: trimmed, stage: "todo" }
          : { kind, name: trimmed };
  return { ...list, items: [...list.items, item(seed, id)], added: list.added + 1 };
}

function update(list: List, id: string, change: (entry: Item) => Item): List {
  return { ...list, items: list.items.map((entry) => (entry.id === id ? change(entry) : entry)) };
}

export function check(list: List, id: string, done: boolean): List {
  return update(list, id, (entry) => (entry.kind === "kanban" ? entry : { ...entry, done }));
}

export function count(list: List, id: string, value: number): List {
  return update(list, id, (entry) =>
    entry.kind === "stepper" ? { ...entry, value: Math.max(0, value) } : entry,
  );
}

export function setAmount(list: List, id: string, amount: number): List {
  return update(list, id, (entry) => (entry.kind === "calculator" ? { ...entry, amount } : entry));
}

export function advance(list: List, id: string): List {
  return update(list, id, (entry) =>
    entry.kind === "kanban" ? { ...entry, stage: stageAfter(entry.stage) ?? entry.stage } : entry,
  );
}

export function columns(list: List): Board {
  const placed: Board = { todo: [], doing: [], done: [] };
  for (const entry of list.items) if (entry.kind === "kanban") placed[entry.stage].push(entry.id);
  return placed;
}

export function arrange(list: List, board: Readonly<Record<string, readonly string[]>>): List {
  const byId = new Map(list.items.map((entry) => [entry.id, entry]));
  const placed: Item[] = [];
  for (const stage of stages) {
    for (const id of board[stage] ?? []) {
      const entry = byId.get(id);
      if (entry?.kind === "kanban") placed.push({ ...entry, stage });
    }
  }
  const moved = new Set(placed.map((entry) => entry.id));
  return { ...list, items: [...placed, ...list.items.filter((entry) => !moved.has(entry.id))] };
}

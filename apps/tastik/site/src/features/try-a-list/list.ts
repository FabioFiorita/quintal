import {
  isDone,
  newItemDefaults,
  stageAfter,
  stages,
  type ItemKind,
  type ItemValues,
  type ListKind,
} from "@tastik/contracts";

export type Item = ItemValues & { readonly id: string; readonly name: string };

type Seed<Value extends ItemValues> = Value extends ItemValues
  ? Pick<Value, "kind"> & Partial<Value> & { readonly name: string }
  : never;

type ItemSeed = Seed<ItemValues>;

export interface ListSeed {
  readonly name: string;
  readonly note: string;
  readonly total?: boolean;
  readonly items: readonly ItemSeed[];
}

export interface List {
  readonly type: ListKind;
  readonly name: string;
  readonly note: string;
  readonly total: boolean;
  readonly items: readonly Item[];
  readonly added: number;
}

function item(seed: ItemSeed, id: string): Item {
  switch (seed.kind) {
    case "simple":
      return { ...newItemDefaults.simple, ...seed, id };
    case "stepper":
      return { ...newItemDefaults.stepper, ...seed, id };
    case "calculator":
      return { ...newItemDefaults.calculator, ...seed, id };
    case "kanban":
      return { ...newItemDefaults.kanban, ...seed, id };
  }
}

export function openList(type: ListKind, seed: ListSeed): List {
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
  return {
    ...list,
    items: [...list.items, item({ kind, name: trimmed }, id)],
    added: list.added + 1,
  };
}

function update(list: List, id: string, change: (entry: Item) => Item): List {
  return { ...list, items: list.items.map((entry) => (entry.id === id ? change(entry) : entry)) };
}

export function check(list: List, id: string, done: boolean): List {
  return update(list, id, (entry) => (entry.kind === "kanban" ? entry : { ...entry, done }));
}

export function count(list: List, id: string, value: number): List {
  return update(list, id, (entry) =>
    entry.kind === "stepper" ? { ...entry, count: Math.max(0, value) } : entry,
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

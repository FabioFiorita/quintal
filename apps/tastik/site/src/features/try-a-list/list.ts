export const listTypes = ["simple", "stepper", "calculator", "kanban", "multi"] as const;
export type ListType = (typeof listTypes)[number];
export type ItemType = Exclude<ListType, "multi">;

export const stages = ["todo", "doing", "done"] as const;
export type Stage = (typeof stages)[number];

interface Row {
  readonly id: string;
  readonly name: string;
}

export type Item =
  | (Row & { readonly type: "simple"; readonly done: boolean })
  | (Row & {
      readonly type: "stepper";
      readonly done: boolean;
      readonly value: number;
      readonly step: number;
    })
  | (Row & { readonly type: "calculator"; readonly done: boolean; readonly value: number })
  | (Row & { readonly type: "kanban"; readonly stage: Stage });

export type ItemSeed =
  | { readonly type: "simple"; readonly name: string; readonly done?: boolean }
  | {
      readonly type: "stepper";
      readonly name: string;
      readonly done?: boolean;
      readonly value: number;
      readonly step?: number;
    }
  | {
      readonly type: "calculator";
      readonly name: string;
      readonly done?: boolean;
      readonly value: number;
    }
  | { readonly type: "kanban"; readonly name: string; readonly stage: Stage };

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
  switch (seed.type) {
    case "simple":
      return { id, type: "simple", name: seed.name, done: seed.done ?? false };
    case "stepper":
      return {
        id,
        type: "stepper",
        name: seed.name,
        done: seed.done ?? false,
        value: seed.value,
        step: seed.step ?? 1,
      };
    case "calculator":
      return {
        id,
        type: "calculator",
        name: seed.name,
        done: seed.done ?? false,
        value: seed.value,
      };
    case "kanban":
      return { id, type: "kanban", name: seed.name, stage: seed.stage };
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

export function isDone(entry: Item): boolean {
  return entry.type === "kanban" ? entry.stage === "done" : entry.done;
}

export function progress(list: List) {
  return { done: list.items.filter(isDone).length, total: list.items.length };
}

export function total(list: List): number {
  return list.items.reduce(
    (sum, entry) => (entry.type === "calculator" ? sum + entry.value : sum),
    0,
  );
}

export function addItem(list: List, name: string): List {
  const trimmed = name.trim();
  if (trimmed === "") return list;
  const type: ItemType = list.type === "multi" ? "simple" : list.type;
  const id = `${list.type}-new-${list.added}`;
  const seed: ItemSeed =
    type === "stepper"
      ? { type, name: trimmed, value: 1 }
      : type === "calculator"
        ? { type, name: trimmed, value: 0 }
        : type === "kanban"
          ? { type, name: trimmed, stage: "todo" }
          : { type, name: trimmed };
  return { ...list, items: [...list.items, item(seed, id)], added: list.added + 1 };
}

function update(list: List, id: string, change: (entry: Item) => Item): List {
  return { ...list, items: list.items.map((entry) => (entry.id === id ? change(entry) : entry)) };
}

export function check(list: List, id: string, done: boolean): List {
  return update(list, id, (entry) => (entry.type === "kanban" ? entry : { ...entry, done }));
}

export function count(list: List, id: string, value: number): List {
  return update(list, id, (entry) =>
    entry.type === "stepper" ? { ...entry, value: Math.max(0, value) } : entry,
  );
}

export function advance(list: List, id: string): List {
  return update(list, id, (entry) =>
    entry.type === "kanban"
      ? { ...entry, stage: stages[(stages.indexOf(entry.stage) + 1) % stages.length] ?? "todo" }
      : entry,
  );
}

export function columns(list: List): Board {
  const placed: Board = { todo: [], doing: [], done: [] };
  for (const entry of list.items) if (entry.type === "kanban") placed[entry.stage].push(entry.id);
  return placed;
}

export function arrange(list: List, board: Board): List {
  const byId = new Map(list.items.map((entry) => [entry.id, entry]));
  const placed: Item[] = [];
  for (const stage of stages) {
    for (const id of board[stage]) {
      const entry = byId.get(id);
      if (entry?.type === "kanban") placed.push({ ...entry, stage });
    }
  }
  const moved = new Set(placed.map((entry) => entry.id));
  return { ...list, items: [...placed, ...list.items.filter((entry) => !moved.has(entry.id))] };
}

import type { ItemKind } from "./values.pure.ts";

export const stages = ["todo", "doing", "done"] as const;

export type Stage = (typeof stages)[number];

export function stageAfter(stage: Stage): Stage | undefined {
  return stage === "done" ? undefined : stages[stages.indexOf(stage) + 1];
}

export type StagedItem = { readonly id: string } & (
  | { readonly kind: "kanban"; readonly stage: Stage }
  | { readonly kind: Exclude<ItemKind, "kanban"> }
);

export function stageColumns(items: readonly StagedItem[]): Record<Stage, string[]> {
  const columns: Record<Stage, string[]> = { todo: [], doing: [], done: [] };
  for (const item of items) if (item.kind === "kanban") columns[item.stage].push(item.id);
  return columns;
}

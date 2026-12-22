import type { Stage } from "./stages.pure.ts";

type Ticked = { readonly kind: "simple" | "stepper" | "calculator"; readonly done: boolean };
type Card = { readonly kind: "kanban"; readonly stage: Stage };
type Cost = { readonly kind: "calculator"; readonly done: boolean; readonly amount: number };
type NotCost = { readonly kind: "simple" | "stepper" | "kanban" };

export function isDone(item: Ticked | Card): boolean {
  return item.kind === "kanban" ? item.stage === "done" : item.done;
}

export function listTotal(items: readonly (Cost | NotCost)[]): number {
  return items.reduce(
    (sum, item) => (item.kind === "calculator" && !item.done ? sum + item.amount : sum),
    0,
  );
}

export function tickedTotal(items: readonly (Cost | NotCost)[]): number | undefined {
  const ticked = items.filter((item) => item.kind === "calculator").filter((item) => item.done);
  return ticked.length === 0 ? undefined : ticked.reduce((sum, item) => sum + item.amount, 0);
}

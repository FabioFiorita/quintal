import type { Stage } from "./stages.pure.ts";

export type ItemValues =
  | { readonly kind: "simple"; readonly done: boolean }
  | {
      readonly kind: "stepper";
      readonly done: boolean;
      readonly count: number;
      readonly step: number;
    }
  | {
      readonly kind: "calculator";
      readonly done: boolean;
      readonly count: number;
      readonly amount: number;
    }
  | { readonly kind: "kanban"; readonly stage: Stage };

type Ticked = { readonly kind: "simple" | "stepper" | "calculator"; readonly done: boolean };
type Card = { readonly kind: "kanban"; readonly stage: Stage };
interface Price {
  readonly amount: number;
  readonly count?: number | undefined;
}
type Cost = Price & { readonly kind: "calculator"; readonly done: boolean };
type NotCost = { readonly kind: "simple" | "stepper" | "kanban" };

export function isDone(item: Ticked | Card): boolean {
  return item.kind === "kanban" ? item.stage === "done" : item.done;
}

export function costOf({ amount, count = 1 }: Price): number {
  return amount * count;
}

export function listTotal(items: readonly (Cost | NotCost)[]): number {
  return items.reduce(
    (sum, item) => (item.kind === "calculator" && !item.done ? sum + costOf(item) : sum),
    0,
  );
}

export function tickedTotal(items: readonly (Cost | NotCost)[]): number | undefined {
  const ticked = items.filter((item) => item.kind === "calculator").filter((item) => item.done);
  return ticked.length === 0 ? undefined : ticked.reduce((sum, item) => sum + costOf(item), 0);
}

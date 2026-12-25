import { isDone, listTotal, newItemDefaults, type Stage } from "@tastik/contracts";
import { createContext, createElement, use, useState, type ReactNode } from "react";
import {
  firstListName,
  starterItems,
  starterLists,
  type StarterItem,
  type StarterListName,
} from "./flow.ts";

export type TryItem = { readonly item: StarterItem } & (
  | { readonly kind: "simple"; readonly done: boolean }
  | { readonly kind: "stepper"; readonly done: boolean; readonly count: number }
  | { readonly kind: "calculator"; readonly done: boolean; readonly amount: number }
  | { readonly kind: "kanban"; readonly stage: Stage }
);
type Tries = Partial<Record<StarterListName, readonly TryItem[]>>;

const TryContext = createContext<[Tries, (tries: Tries) => void] | undefined>(undefined);

export function TryListProvider({ children }: { children: ReactNode }) {
  const state = useState<Tries>({});
  return createElement(TryContext.Provider, { value: state }, children);
}

function useTries() {
  const tries = use(TryContext);
  if (tries === undefined) throw new Error("Wrap the first run in TryListProvider.");
  return tries;
}

export function useFirstRunStepDone() {
  const [tries] = useTries();
  return (step: string, answers: Parameters<typeof firstListName>[0]) =>
    step !== "demo" || tries[firstListName(answers)] !== undefined;
}

export function startingItems(name: StarterListName): readonly TryItem[] {
  const { kind, items } = starterLists[name];
  return items.map((item): TryItem => {
    const values: { done?: boolean; count?: number; amount?: number; stage?: Stage } =
      starterItems[item];
    const done = values.done ?? false;
    switch (kind) {
      case "kanban":
        return { item, kind, stage: values.stage ?? newItemDefaults.kanban.stage };
      case "stepper":
        return { item, kind, done, count: values.count ?? newItemDefaults.stepper.count };
      case "calculator":
        return { item, kind, done, amount: values.amount ?? newItemDefaults.calculator.amount };
      case "simple":
        return { item, kind, done };
    }
  });
}

export function useTryList(name: StarterListName) {
  const [tries, setTries] = useTries();
  const items = tries[name] ?? startingItems(name);
  const change = (index: number, next: (item: TryItem) => TryItem) =>
    setTries({ ...tries, [name]: items.map((item, at) => (at === index ? next(item) : item)) });
  return {
    items,
    done: items.filter(isDone).length,
    total: listTotal(items),
    tick: (index: number, done: boolean) =>
      change(index, (item) => (item.kind === "kanban" ? item : { ...item, done })),
    count: (index: number, count: number) =>
      change(index, (item) => (item.kind === "stepper" ? { ...item, count } : item)),
    move: (index: number, stage: Stage) =>
      change(index, (item) => (item.kind === "kanban" ? { ...item, stage } : item)),
  };
}

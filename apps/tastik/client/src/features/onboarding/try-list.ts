import type { Stage } from "@tastik/contracts";
import { createContext, createElement, use, useState, type ReactNode } from "react";
import { starterItems, starterLists, type StarterItem, type StarterListName } from "./flow.ts";

export type TryItem = {
  readonly item: StarterItem;
  readonly done: boolean;
  readonly count?: number | undefined;
  readonly amount?: number | undefined;
  readonly stage?: Stage | undefined;
};
export type TryChange = Partial<Pick<TryItem, "done" | "count" | "stage">>;
type Tries = { tried: boolean; lists: Partial<Record<StarterListName, readonly TryItem[]>> };

const TryContext = createContext<[Tries, (tries: Tries) => void] | undefined>(undefined);

export function TryListProvider({ children }: { children: ReactNode }) {
  const state = useState<Tries>({ tried: false, lists: {} });
  return createElement(TryContext.Provider, { value: state }, children);
}

function useTries() {
  const tries = use(TryContext);
  if (tries === undefined) throw new Error("Wrap the first run in TryListProvider.");
  return tries;
}

export function useTriedList() {
  return useTries()[0].tried;
}

export function startingItems(name: StarterListName): readonly TryItem[] {
  return starterLists[name].items.map((item) => {
    const values: { done?: boolean; count?: number; amount?: number; stage?: Stage } =
      starterItems[item];
    return {
      item,
      done: values.done ?? false,
      count: values.count,
      amount: values.amount,
      stage: values.stage,
    };
  });
}

export function tryDone(item: TryItem) {
  return item.stage === undefined ? item.done : item.stage === "done";
}

export function tryTotal(items: readonly TryItem[]) {
  return items.reduce(
    (sum, item) => (item.amount !== undefined && !item.done ? sum + item.amount : sum),
    0,
  );
}

export function useTryList(name: StarterListName) {
  const [tries, setTries] = useTries();
  const items = tries.lists[name] ?? startingItems(name);
  return {
    items,
    done: items.filter(tryDone).length,
    total: tryTotal(items),
    change(index: number, changes: TryChange) {
      setTries({
        tried: true,
        lists: {
          ...tries.lists,
          [name]: items.map((item, at) => (at === index ? { ...item, ...changes } : item)),
        },
      });
    },
  };
}

import { useSyncExternalStore } from "react";
import { subscribeToAppReturns } from "./app-returns.ts";

function today() {
  return new Intl.DateTimeFormat("en-CA").format(Date.now());
}

export function useToday() {
  return useSyncExternalStore(subscribeToAppReturns, today, today);
}

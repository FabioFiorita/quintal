import { useSyncExternalStore } from "react";
import { subscribeToAppReturns } from "./app-returns.ts";

const second = 1000;

function today() {
  return new Intl.DateTimeFormat("en-CA").format(Date.now());
}

function thisSecond() {
  return new Date(Math.floor(Date.now() / second) * second).toISOString();
}

export function useToday() {
  return useSyncExternalStore(subscribeToAppReturns, today, today);
}

export function useNow() {
  return useSyncExternalStore(subscribeToAppReturns, thisSecond, thisSecond);
}

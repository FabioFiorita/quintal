import { useRenderAgainAt } from "@quintal/ui/mobile";
import { useSyncExternalStore } from "react";
import { localDate } from "../dates.ts";
import { subscribeToAppReturns } from "./app-returns.ts";

const second = 1000;

function today() {
  return localDate(Date.now());
}

function midnightAfter(date: string) {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(year, month - 1, day + 1).getTime();
}

function thisSecond() {
  return new Date(Math.floor(Date.now() / second) * second).toISOString();
}

export function useToday() {
  const date = useSyncExternalStore(subscribeToAppReturns, today, today);
  useRenderAgainAt(midnightAfter(date));
  return date;
}

export function useNow() {
  return useSyncExternalStore(subscribeToAppReturns, thisSecond, thisSecond);
}

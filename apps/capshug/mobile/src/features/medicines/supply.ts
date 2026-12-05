import { daysOfStockLeft, type Supply } from "@capshug/contracts";

export type RunsOut =
  | { readonly kind: "ranOut" }
  | { readonly kind: "today" }
  | { readonly kind: "tomorrow" }
  | { readonly kind: "inDays"; readonly days: number };

export function runsOut(medicine: Supply): RunsOut | null {
  if (medicine.stock !== null && medicine.stock <= 0) return { kind: "ranOut" };
  const days = daysOfStockLeft(medicine);
  if (days === null) return null;
  if (days < 1) return { kind: "today" };
  if (days < 2) return { kind: "tomorrow" };
  return { kind: "inDays", days: Math.floor(days) };
}

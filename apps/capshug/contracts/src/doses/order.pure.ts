import { compareNames } from "../medicines/values.pure.ts";

export function dayOrder<Listed extends { readonly id: string; readonly dueAt: string }>(
  nameOf: (dose: Listed) => string,
) {
  return (a: Listed, b: Listed) =>
    a.dueAt.localeCompare(b.dueAt) ||
    compareNames(nameOf(a), nameOf(b)) ||
    a.id.localeCompare(b.id);
}

export const historiesKey = ["capshug", "history"] as const;

export function historyKey(date: string) {
  return [...historiesKey, date] as const;
}

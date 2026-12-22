export const historiesKey = ["capshug", "history"] as const;

export function historyKey(date: string, personId?: string) {
  return [...historiesKey, date, personId ?? null] as const;
}

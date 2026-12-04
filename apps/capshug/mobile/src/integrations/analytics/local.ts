import { createAnalytics, type AnalyticsEntry } from "./events.ts";

export function createLocalAnalytics(onEntry?: (entry: AnalyticsEntry) => void) {
  const entries: AnalyticsEntry[] = [];
  const analytics = createAnalytics((entry) => {
    entries.push(entry);
    onEntry?.(entry);
  });
  const read = () => entries.map((entry) => ({ ...entry, properties: { ...entry.properties } }));
  return { analytics, read };
}

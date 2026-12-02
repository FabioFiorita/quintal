import { createAnalytics, type AnalyticsEntry } from "./events.ts";

export function createLocalAnalytics() {
  const entries: AnalyticsEntry[] = [];
  const analytics = createAnalytics((entry) => entries.push(entry));
  const read = () => entries.map((entry) => ({ ...entry, properties: { ...entry.properties } }));
  return { analytics, read };
}

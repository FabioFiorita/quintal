import { createAnalytics, type AnalyticsEntry } from "./events.ts";

function copy<Entry extends AnalyticsEntry>(entry: Entry): Entry {
  return { ...entry, properties: { ...entry.properties } };
}

export function createLocalAnalytics(onRecord?: (entry: AnalyticsEntry) => void) {
  const entries: AnalyticsEntry[] = [];
  const read = () => entries.map(copy);
  const analytics = createAnalytics((entry) => {
    entries.push(entry);
    onRecord?.(copy(entry));
  });
  return { analytics, read };
}

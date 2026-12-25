import { createAnalytics, type AnalyticsEntry, type EventSchemas } from "./events.ts";

export function createLocalAnalytics<Schemas extends EventSchemas>(
  eventSchemas: Schemas,
  onEntry?: (entry: AnalyticsEntry<Schemas>) => void,
) {
  const entries: AnalyticsEntry<Schemas>[] = [];
  const analytics = createAnalytics(eventSchemas, (entry) => {
    entries.push(entry);
    onEntry?.(entry);
  });
  const read = () => entries.map((entry) => ({ ...entry, properties: { ...entry.properties } }));
  return { analytics, read };
}

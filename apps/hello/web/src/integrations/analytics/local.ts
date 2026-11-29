import { createAnalytics, type AnalyticsEntry } from "./events.ts";

declare global {
  interface Window {
    __helloAnalytics?: () => AnalyticsEntry[];
  }
}

export function createLocalAnalytics(exposeForVerification = false) {
  const entries: AnalyticsEntry[] = [];
  const read = () => structuredClone(entries);
  const analytics = createAnalytics((entry) => entries.push(entry));
  if (exposeForVerification) window.__helloAnalytics = read;
  return { analytics, read };
}

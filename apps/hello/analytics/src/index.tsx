import { createContext, useContext, type ReactNode } from "react";
import type { Analytics } from "./events.ts";

const AnalyticsContext = createContext<Analytics | undefined>(undefined);

export function AnalyticsProvider({
  analytics,
  children,
}: {
  analytics: Analytics;
  children: ReactNode;
}) {
  return <AnalyticsContext value={analytics}>{children}</AnalyticsContext>;
}

export function useAnalytics() {
  const analytics = useContext(AnalyticsContext);
  if (!analytics) throw new Error("AnalyticsProvider is missing.");
  return analytics;
}

export type { Analytics, AnalyticsEntry } from "./events.ts";

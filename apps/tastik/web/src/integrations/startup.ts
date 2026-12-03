import type { Locale } from "@tastik/i18n";
import type { Analytics } from "./analytics/events.ts";
import type { ErrorReporting } from "./error-reporting/reports.ts";
import type { Purchases } from "./purchases/plans.ts";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
  purchases: Purchases;
}

declare global {
  interface Window {
    __tastik?: {
      analytics: () => unknown[];
      errors: () => unknown[];
      purchases: () => unknown[];
      nextPurchase: (outcome: "bought" | "cancelled" | "failed") => void;
    };
  }
}

async function revenueCatOr(key: string, local: () => Purchases) {
  if (key === "") return local();
  const { createRevenueCatPurchases } = await import("./purchases/revenuecat.ts");
  return createRevenueCatPurchases(key);
}

export async function startIntegrations({
  locale,
  onLocalPurchase,
}: {
  locale: Locale;
  onLocalPurchase?: () => void;
}): Promise<Integrations> {
  const key = import.meta.env.VITE_POSTHOG_KEY?.trim() ?? "";
  const revenueCatKey = import.meta.env.VITE_REVENUECAT_KEY?.trim() ?? "";
  const local =
    import.meta.env.VITE_TASTIK_INTEGRATIONS === "local" || (import.meta.env.DEV && key === "");
  if (local) {
    const [{ createLocalAnalytics }, { createLocalErrorReporting }, { createLocalPurchases }] =
      await Promise.all([
        import("./analytics/local.ts"),
        import("./error-reporting/local.ts"),
        import("./purchases/local.ts"),
      ]);
    const analytics = createLocalAnalytics();
    const errors = createLocalErrorReporting();
    const local = createLocalPurchases({ locale, onBought: onLocalPurchase });
    window.__tastik = {
      analytics: analytics.read,
      errors: errors.read,
      purchases: local.read,
      nextPurchase: local.nextPurchase,
    };
    return {
      analytics: analytics.analytics,
      reporting: errors.reporting,
      purchases: await revenueCatOr(revenueCatKey, () => local.purchases),
    };
  }
  if (key === "") throw new Error("Set VITE_POSTHOG_KEY when building the web app for release.");
  if (revenueCatKey === "") {
    throw new Error("Set VITE_REVENUECAT_KEY when building the web app for release.");
  }
  const [
    { createPostHogAnalytics },
    { createPostHogErrorReporting },
    { createRevenueCatPurchases },
  ] = await Promise.all([
    import("./analytics/posthog.ts"),
    import("./error-reporting/posthog.ts"),
    import("./purchases/revenuecat.ts"),
  ]);
  return {
    analytics: createPostHogAnalytics(key),
    reporting: createPostHogErrorReporting(key),
    purchases: createRevenueCatPurchases(revenueCatKey),
  };
}

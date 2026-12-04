import type { Locale } from "@tastik/i18n";
import type { Analytics } from "./analytics/events.ts";
import { errorContextSchema, type ErrorReporting } from "./error-reporting/reports.ts";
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
      purchases?: () => unknown[];
      nextPurchase?: (outcome: "bought" | "cancelled" | "failed") => void;
    };
  }
}

async function analyticsAndErrorsInThePage() {
  const [{ createLocalAnalytics }, { createLocalErrorReporting }] = await Promise.all([
    import("./analytics/local.ts"),
    import("@quintal/integrations/error-reporting/local"),
  ]);
  const analytics = createLocalAnalytics();
  const errors = createLocalErrorReporting(errorContextSchema);
  return {
    analytics: analytics.analytics,
    reporting: errors.reporting,
    read: { analytics: analytics.read, errors: errors.read },
  };
}

async function revenueCatOr(key: string, local: () => Purchases) {
  if (key === "") return local();
  const { createRevenueCatPurchases } = await import("./purchases/revenuecat.ts");
  return createRevenueCatPurchases(key);
}

function requiredRevenueCatKey(key: string) {
  if (key === "") throw new Error("Set VITE_REVENUECAT_KEY when building the web app for release.");
  return key;
}

export async function startIntegrations({
  locale,
  onLocalPurchase,
  checkout,
}: {
  locale: Locale;
  onLocalPurchase?: () => void;
  checkout?: string;
}): Promise<Integrations> {
  const integrations = await integrationsFor({ locale, onLocalPurchase });
  if (checkout === undefined) return integrations;
  const { checkoutInBrowser } = await import("./purchases/checkout-in-browser.ts");
  return {
    ...integrations,
    purchases: checkoutInBrowser(integrations.purchases, {
      checkout,
      open: (url) => void window.open(url, "_blank", "noopener"),
    }),
  };
}

async function integrationsFor({
  locale,
  onLocalPurchase,
}: {
  locale: Locale;
  onLocalPurchase?: () => void;
}): Promise<Integrations> {
  const key = import.meta.env.VITE_POSTHOG_KEY?.trim() ?? "";
  const revenueCatKey = import.meta.env.VITE_REVENUECAT_KEY?.trim() ?? "";
  const integrations = import.meta.env.VITE_TASTIK_INTEGRATIONS;
  if (integrations === "local" || (import.meta.env.DEV && key === "")) {
    const [{ read, ...inThePage }, { createLocalPurchases }] = await Promise.all([
      analyticsAndErrorsInThePage(),
      import("./purchases/local.ts"),
    ]);
    const local = createLocalPurchases({ locale, onBought: onLocalPurchase });
    window.__tastik = { ...read, purchases: local.read, nextPurchase: local.nextPurchase };
    return { ...inThePage, purchases: await revenueCatOr(revenueCatKey, () => local.purchases) };
  }
  if (integrations === "development") {
    const [{ read, ...inThePage }, { createRevenueCatPurchases }] = await Promise.all([
      analyticsAndErrorsInThePage(),
      import("./purchases/revenuecat.ts"),
    ]);
    window.__tastik = read;
    return {
      ...inThePage,
      purchases: createRevenueCatPurchases(requiredRevenueCatKey(revenueCatKey)),
    };
  }
  if (key === "") throw new Error("Set VITE_POSTHOG_KEY when building the web app for release.");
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
    purchases: createRevenueCatPurchases(requiredRevenueCatKey(revenueCatKey)),
  };
}

import { aiChoiceOnDevice, type AiChoiceOnDevice, type AiChoiceStorage } from "@quintal/ai/client";
import type { SpeechRecognition } from "@quintal/integrations/speech";
import type { LocalSpeechReply } from "@quintal/integrations/speech/local";
import type { Locale } from "@tastik/i18n";
import type { Analytics } from "./analytics/events.ts";
import { errorContextSchema, type ErrorReporting } from "./error-reporting/reports.ts";
import type { PaywallInPage, Purchases } from "./purchases/paywall.ts";
import { browserSpeech } from "./speech.ts";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
  purchases: Purchases;
  speech: SpeechRecognition;
  aiChoice: (accountId: string) => AiChoiceOnDevice;
}

export function accountAiChoice(storage: AiChoiceStorage, accountId: string) {
  return aiChoiceOnDevice({
    getItem: (key) => storage.getItem(`${key}:${accountId}`),
    setItem: (key, value) => storage.setItem(`${key}:${accountId}`, value),
  });
}

declare global {
  interface Window {
    __tastik?: {
      analytics: () => unknown[];
      errors: () => unknown[];
      purchases?: () => unknown[];
      nextSpeech?: (reply: LocalSpeechReply) => void;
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

const previewOffering = import.meta.env.VITE_REVENUECAT_PREVIEW_OFFERING?.trim() || undefined;

async function revenueCatOr(key: string, locale: Locale, local: () => PaywallInPage) {
  if (key === "") return local();
  const { createRevenueCatPurchases } = await import("./purchases/revenuecat.ts");
  return createRevenueCatPurchases(key, { locale, previewOffering });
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
  const integrations = {
    ...(await integrationsFor({ locale, onLocalPurchase })),
    aiChoice: (accountId: string) => accountAiChoice(localStorage, accountId),
  };
  if (checkout === undefined) return integrations;
  const { checkoutInBrowser } = await import("./purchases/checkout-in-browser.ts");
  return {
    ...integrations,
    purchases: checkoutInBrowser({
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
}): Promise<Omit<Integrations, "aiChoice">> {
  const key = import.meta.env.VITE_POSTHOG_KEY?.trim() ?? "";
  const revenueCatKey = import.meta.env.VITE_REVENUECAT_KEY?.trim() ?? "";
  const integrations = import.meta.env.VITE_TASTIK_INTEGRATIONS;
  if (integrations === "local" || (import.meta.env.DEV && key === "")) {
    const [{ read, ...inThePage }, { createLocalPurchases }, { createLocalSpeech }] =
      await Promise.all([
        analyticsAndErrorsInThePage(),
        import("./purchases/local.ts"),
        import("@quintal/integrations/speech/local"),
      ]);
    const local = createLocalPurchases({ locale, onBought: onLocalPurchase });
    const speech = createLocalSpeech({ supported: window.tastikDesktop === undefined });
    window.__tastik = {
      ...read,
      purchases: local.read,
      nextSpeech: (reply) => speech.setReply(reply),
    };
    return {
      ...inThePage,
      purchases: await revenueCatOr(revenueCatKey, locale, () => local.purchases),
      speech: speech.speech,
    };
  }
  if (integrations === "development") {
    const [{ read, ...inThePage }, { createRevenueCatPurchases }] = await Promise.all([
      analyticsAndErrorsInThePage(),
      import("./purchases/revenuecat.ts"),
    ]);
    window.__tastik = read;
    return {
      ...inThePage,
      purchases: createRevenueCatPurchases(requiredRevenueCatKey(revenueCatKey), {
        locale,
        previewOffering,
      }),
      speech: browserSpeech(window),
    };
  }
  if (key === "") throw new Error("Set VITE_POSTHOG_KEY when building the web app for release.");
  const [
    { createAnalytics, eventSchemas },
    { createPostHogAnalytics, createPostHogErrorReporting },
    { createRevenueCatPurchases },
  ] = await Promise.all([
    import("./analytics/events.ts"),
    import("@quintal/integrations/web/posthog"),
    import("./purchases/revenuecat.ts"),
  ]);
  return {
    analytics: createPostHogAnalytics(createAnalytics, key, eventSchemas, { keepVisitor: true }),
    reporting: createPostHogErrorReporting(key, errorContextSchema, { keepVisitor: true }),
    purchases: createRevenueCatPurchases(requiredRevenueCatKey(revenueCatKey), { locale }),
    speech: browserSpeech(window),
  };
}

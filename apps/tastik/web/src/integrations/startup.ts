import { aiChoices, type AiChoices } from "@quintal/ai/client";
import appVersion from "@tastik/contracts/app-version.json";
import type { SpeechRecognition } from "@quintal/integrations/speech";
import type { LocalSpeechReply } from "@quintal/integrations/speech/local";
import type { Locale } from "@tastik/i18n";
import type { ReadInPage } from "@quintal/integrations/web/kept-in-page";
import { startPageReporting, type PageReporting } from "@quintal/integrations/web/start-reporting";
import { screens, type Screen } from "../screens.ts";
import { eventSchemas } from "./analytics/events.ts";
import type { PaywallInPage, Purchases } from "./purchases/paywall.ts";
import { createRevenueCatPurchases } from "./purchases/revenuecat.ts";
import { browserSpeech } from "./speech.ts";

export interface Integrations extends PageReporting<typeof eventSchemas, Screen> {
  purchases: Purchases;
  speech: SpeechRecognition;
  aiChoice: AiChoices;
}

declare global {
  interface Window {
    __tastik?: ReadInPage & {
      purchases?: () => unknown[];
      nextSpeech?: (reply: LocalSpeechReply) => void;
    };
  }
}

const reported = { eventSchemas, screens };

const previewOffering = import.meta.env.VITE_REVENUECAT_PREVIEW_OFFERING?.trim() || undefined;

function revenueCatOr(key: string, locale: Locale, local: () => PaywallInPage) {
  if (key === "") return local();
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
  onLocalPurchase?: () => unknown;
  checkout?: string;
}): Promise<Integrations> {
  const integrations = {
    ...(await integrationsFor({ locale, onLocalPurchase })),
    aiChoice: aiChoices(localStorage),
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
  onLocalPurchase?: () => unknown;
}): Promise<Omit<Integrations, "aiChoice">> {
  const key = import.meta.env.VITE_POSTHOG_KEY?.trim() ?? "";
  const revenueCatKey = import.meta.env.VITE_REVENUECAT_KEY?.trim() ?? "";
  const integrations = import.meta.env.VITE_TASTIK_INTEGRATIONS;
  if (integrations === "local" || (import.meta.env.DEV && key === "")) {
    const [{ keepReportingInPage }, { createLocalPurchases }, { createLocalSpeech }] =
      await Promise.all([
        import("@quintal/integrations/web/kept-in-page"),
        import("./purchases/local.ts"),
        import("@quintal/integrations/speech/local"),
      ]);
    const { read, ...inThePage } = keepReportingInPage(reported);
    const local = createLocalPurchases({ locale, onBought: onLocalPurchase });
    const speech = createLocalSpeech({ supported: window.tastikDesktop === undefined });
    window.__tastik = {
      ...read,
      purchases: local.read,
      nextSpeech: (reply) => speech.setReply(reply),
    };
    return {
      ...inThePage,
      purchases: revenueCatOr(revenueCatKey, locale, () => local.purchases),
      speech: speech.speech,
    };
  }
  if (integrations === "development") {
    const { keepReportingInPage } = await import("@quintal/integrations/web/kept-in-page");
    const { read, ...inThePage } = keepReportingInPage(reported);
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
  return {
    ...startPageReporting({
      ...reported,
      key,
      app: {
        name: window.tastikDesktop ? "desktop" : "web",
        version: window.tastikDesktop?.updates.running || appVersion.version,
      },
    }),
    purchases: createRevenueCatPurchases(requiredRevenueCatKey(revenueCatKey), { locale }),
    speech: browserSpeech(window),
  };
}

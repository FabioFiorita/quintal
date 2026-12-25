import { useLocale } from "@quintal/i18n/language";
import type { Locale } from "@quintal/i18n/locales";
import { createContext, use, type ReactNode } from "react";

interface RecordsScreens<ScreenName> {
  analytics: {
    record(event: "screen_viewed", properties: { screen: ScreenName; locale: Locale }): void;
  };
}

export function createIntegrationsContext<
  Integrations extends RecordsScreens<ScreenName>,
  ScreenName = never,
>() {
  const IntegrationsContext = createContext<Integrations | undefined>(undefined);

  function IntegrationsProvider({
    integrations,
    children,
  }: {
    integrations: Integrations;
    children: ReactNode;
  }) {
    return <IntegrationsContext value={integrations}>{children}</IntegrationsContext>;
  }

  function useIntegrations(): Integrations {
    const integrations = use(IntegrationsContext);
    if (!integrations) throw new Error("Wrap the app in IntegrationsProvider.");
    return integrations;
  }

  function useScreenViewed() {
    const locale = useLocale();
    const { analytics } = useIntegrations();
    return (screen: ScreenName) => () => analytics.record("screen_viewed", { screen, locale });
  }

  return { IntegrationsProvider, useIntegrations, useScreenViewed };
}

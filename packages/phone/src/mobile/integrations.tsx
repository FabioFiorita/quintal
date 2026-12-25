import { useLocale } from "@quintal/i18n/language";
import type { Locale } from "@quintal/i18n/locales";
import { createContext, use, type ReactNode } from "react";
import type { PhoneEventSchemas } from "./events.ts";
import type { FirstRunOnPhone, PhoneIntegrations } from "./start-integrations.ts";

interface RecordsScreens<Screen> {
  analytics: {
    record(event: "screen_viewed", properties: { screen: Screen; locale: Locale }): void;
  };
}

const IntegrationsContext = createContext<unknown>(undefined);

function useIntegrationsOf<Integrations>() {
  const integrations = use(IntegrationsContext);
  if (!integrations) throw new Error("Wrap the app in IntegrationsProvider.");
  return integrations as Integrations;
}

function useScreenViewedOf<Screen>() {
  const locale = useLocale();
  const { analytics } = useIntegrationsOf<RecordsScreens<Screen>>();
  return (screen: Screen) => () => analytics.record("screen_viewed", { screen, locale });
}

export const useSharedIntegrations = useIntegrationsOf<
  PhoneIntegrations<PhoneEventSchemas> & FirstRunOnPhone
>;
export const useSharedScreenViewed = useScreenViewedOf<
  PhoneEventSchemas["screen_viewed"]["shape"]["screen"]["options"][number]
>;

export function IntegrationsProvider<Integrations>({
  integrations,
  children,
}: {
  integrations: Integrations;
  children: ReactNode;
}) {
  return <IntegrationsContext value={integrations}>{children}</IntegrationsContext>;
}

export function integrationHooks<
  Integrations extends PhoneIntegrations<PhoneEventSchemas> & FirstRunOnPhone,
>() {
  type Screen = Integrations extends RecordsScreens<infer Name> ? Name : never;
  return {
    useIntegrations: useIntegrationsOf<Integrations>,
    useScreenViewed: useScreenViewedOf<Screen>,
  };
}

import { useLocale } from "@quintal/i18n/language";
import type { Locale } from "@quintal/i18n/locales";
import { createIntegrationsContext } from "@quintal/integrations/provider";
import type { PhoneEventSchemas } from "./events.ts";
import type { FirstRunOnPhone, PhoneIntegrations } from "./start-integrations.ts";

interface RecordsScreens<Screen> {
  analytics: {
    record(event: "screen_viewed", properties: { screen: Screen; locale: Locale }): void;
  };
}

const { IntegrationsProvider, useIntegrations } = createIntegrationsContext<unknown>();
export { IntegrationsProvider };

const useIntegrationsOf = <Integrations,>() => useIntegrations() as Integrations;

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

export function integrationHooks<
  Integrations extends PhoneIntegrations<PhoneEventSchemas> & FirstRunOnPhone,
>() {
  type Screen = Integrations extends RecordsScreens<infer Name> ? Name : never;
  return {
    useIntegrations: useIntegrationsOf<Integrations>,
    useScreenViewed: useScreenViewedOf<Screen>,
  };
}

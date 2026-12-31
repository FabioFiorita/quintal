import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { useLocale } from "@quintal/i18n/language";
import type { Locale } from "@quintal/i18n/locales";
import type { EventAnalytics, EventSchemas } from "@quintal/integrations/analytics";
import type { Haptics } from "@quintal/integrations/haptics";
import type { ErrorReporting } from "@quintal/integrations/mobile";
import { createIntegrationsContext } from "@quintal/integrations/provider";
import type { ReviewPrompt } from "@quintal/integrations/review";
import type { OnboardingOnDevice } from "@quintal/onboarding/client";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type { AppEventSchemas } from "./app-events.ts";
import type { StartingPointTools } from "./starting-points.tsx";

export interface AppIntegrations<Schemas extends EventSchemas> {
  analytics: EventAnalytics<Schemas>;
  reporting: ErrorReporting;
  haptics: Haptics;
  nativeSignIn: NativeSignIn;
  reviewPrompt: ReviewPrompt;
  startingPoints?: StartingPointTools;
  errorDetail?: (error: Error) => string;
}

export interface KeptUntilSignOut {
  onboarding: OnboardingOnDevice;
  forgetOnSignOut: (queryClient: QueryClient, sessionKey: QueryKey) => unknown;
}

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

export function integrationHooks<Integrations extends AppIntegrations<AppEventSchemas>>() {
  type Screen = Integrations extends RecordsScreens<infer Name> ? Name : never;
  return {
    useIntegrations: useIntegrationsOf<Integrations>,
    useScreenViewed: useScreenViewedOf<Screen>,
  };
}

export const { useIntegrations: useAppIntegrations, useScreenViewed: useAppScreenViewed } =
  integrationHooks<AppIntegrations<AppEventSchemas> & KeptUntilSignOut>();

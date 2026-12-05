import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { createLocalSpeech, type LocalSpeechOptions } from "@quintal/integrations/speech/local";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { memoryStorage, onboardingOnDevice } from "@quintal/onboarding/client";
import {
  createTastikQueryClient,
  tastikOnboarding,
  TastikClientProvider,
  useLists,
} from "@tastik/client";
import { createLocalTastikClient, type LocalTastikClientOptions } from "@tastik/client/local";
import type { Locale } from "@tastik/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { tastikDevTools } from "../development-tools.ts";
import { OpenPaywallOnRefusal } from "../features/paywall/open-on-refusal.tsx";
import { createAnalytics } from "../integrations/analytics/events.ts";
import { createLocalFiles } from "../integrations/files/local.ts";
import { createLocalHaptics } from "../integrations/haptics/local.ts";
import { IntegrationsProvider } from "../integrations/provider.ts";
import { createLocalPurchases } from "../integrations/purchases/local.tsx";
import { LanguageProvider } from "../ui/index.ts";

type LocalClient = ReturnType<typeof createLocalTastikClient>;

export function useTestScreen() {
  const { render } = useScreenRoot();

  async function show(
    screen: ReactNode,
    {
      locale = "en",
      signedOut = false,
      before,
      speech: speechOptions = {},
      devTools = false,
      ...options
    }: Omit<LocalTastikClientOptions, "signedIn"> & {
      locale?: Locale;
      devTools?: boolean;
      signedOut?: boolean;
      speech?: LocalSpeechOptions;
      before?: (client: LocalClient) => Promise<void>;
    } = {},
  ) {
    const client = createLocalTastikClient({ ...options, signedIn: true });
    await before?.(client);
    if (signedOut) await client.signOut();
    const analytics = createLocalAnalytics(createAnalytics);
    const purchases = createLocalPurchases({ locale, onBought: client.subscribe });
    const files = createLocalFiles();
    const speech = createLocalSpeech(speechOptions);
    const onboarding = onboardingOnDevice(memoryStorage(), tastikOnboarding);
    const integrations = {
      onboarding,
      speech: speech.speech,
      analytics: analytics.analytics,
      reporting: createLocalErrorReporting(errorContextSchema).reporting,
      haptics: createLocalHaptics().haptics,
      files: files.files,
      purchases: purchases.purchases,
      devTools: devTools ? tastikDevTools(() => client, onboarding) : undefined,
    };
    render(
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <TastikClientProvider client={client}>
            <QueryClientProvider client={createTastikQueryClient(client)}>
              <OpenPaywallOnRefusal />
              {screen}
            </QueryClientProvider>
          </TastikClientProvider>
        </IntegrationsProvider>
      </LanguageProvider>,
    );
    return { client, analytics, purchases, files, speech, onboarding };
  }

  return { show };
}

export function FirstList({ screen }: { screen: (listId: string) => ReactNode }) {
  const listId = useLists().data?.[0]?.id;
  return listId === undefined ? null : screen(listId);
}

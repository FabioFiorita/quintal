import {
  createLocalAnalytics,
  createLocalErrorReporting,
} from "@quintal/integrations/mobile/local";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { createTastikQueryClient, TastikClientProvider, useLists } from "@tastik/client";
import { createLocalTastikClient, type LocalTastikClientOptions } from "@tastik/client/local";
import type { Locale } from "@tastik/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { createAnalytics } from "../integrations/analytics/events.ts";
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
      ...options
    }: Omit<LocalTastikClientOptions, "signedIn"> & {
      locale?: Locale;
      signedOut?: boolean;
      before?: (client: LocalClient) => Promise<void>;
    } = {},
  ) {
    const client = createLocalTastikClient({ ...options, signedIn: true });
    await before?.(client);
    if (signedOut) await client.signOut();
    const analytics = createLocalAnalytics(createAnalytics);
    const purchases = createLocalPurchases({ locale, onBought: client.subscribe });
    const integrations = {
      analytics: analytics.analytics,
      reporting: createLocalErrorReporting().reporting,
      haptics: createLocalHaptics().haptics,
      purchases: purchases.purchases,
    };
    render(
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <TastikClientProvider client={client}>
            <QueryClientProvider client={createTastikQueryClient(client)}>
              {screen}
            </QueryClientProvider>
          </TastikClientProvider>
        </IntegrationsProvider>
      </LanguageProvider>,
    );
    return { client, analytics, purchases };
  }

  return { show };
}

export function FirstList({ screen }: { screen: (listId: string) => ReactNode }) {
  const listId = useLists().data?.[0]?.id;
  return listId === undefined ? null : screen(listId);
}

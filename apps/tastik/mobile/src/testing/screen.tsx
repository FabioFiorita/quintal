import { createTastikQueryClient, TastikClientProvider } from "@tastik/client";
import { createLocalTastikClient, type LocalTastikClientOptions } from "@tastik/client/local";
import type { Locale } from "@tastik/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach } from "vitest";
import { createLocalAnalytics } from "../integrations/analytics/local.ts";
import { createLocalErrorReporting } from "../integrations/error-reporting/local.ts";
import { createLocalHaptics } from "../integrations/haptics/local.ts";
import { IntegrationsProvider } from "../integrations/provider.tsx";
import { createLocalPurchases } from "../integrations/purchases/local.ts";
import { LanguageProvider } from "../ui/index.ts";

type LocalClient = ReturnType<typeof createLocalTastikClient>;

export function useTestScreen() {
  const state = {} as { root: Root; container: HTMLDivElement };

  beforeEach(() => {
    state.container = document.createElement("div");
    document.body.append(state.container);
    state.root = createRoot(state.container);
  });

  afterEach(() => {
    state.root.unmount();
    state.container.remove();
  });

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
    const analytics = createLocalAnalytics();
    const integrations = {
      analytics: analytics.analytics,
      reporting: createLocalErrorReporting().reporting,
      haptics: createLocalHaptics().haptics,
      purchases: createLocalPurchases({ locale, onBought: client.subscribe }).purchases,
    };
    state.root.render(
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
    return { client, analytics };
  }

  return { show };
}

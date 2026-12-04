import { CapshugClientProvider, createCapshugQueryClient } from "@capshug/client";
import { createLocalCapshugClient, type LocalCapshugClientOptions } from "@capshug/client/local";
import type { Locale } from "@capshug/i18n";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { createLocalAnalytics } from "../integrations/analytics/local.ts";
import { createLocalErrorReporting } from "../integrations/error-reporting/local.ts";
import { IntegrationsProvider } from "../integrations/provider.tsx";
import { LanguageProvider } from "../ui/index.ts";

export function useTestScreen() {
  const { render } = useScreenRoot();

  async function show(
    screen: ReactNode,
    {
      locale = "en",
      ...options
    }: LocalCapshugClientOptions & {
      locale?: Locale;
    } = {},
  ) {
    const client = createLocalCapshugClient(options);
    const analytics = createLocalAnalytics();
    const integrations = {
      analytics: analytics.analytics,
      reporting: createLocalErrorReporting().reporting,
    };
    render(
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <CapshugClientProvider client={client}>
            <QueryClientProvider client={createCapshugQueryClient()}>{screen}</QueryClientProvider>
          </CapshugClientProvider>
        </IntegrationsProvider>
      </LanguageProvider>,
    );
    return { client, analytics };
  }

  return { show };
}

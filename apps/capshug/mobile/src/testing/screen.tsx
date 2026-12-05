import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { createLocalSpeech, type LocalSpeechOptions } from "@quintal/integrations/speech/local";
import { CapshugClientProvider } from "@capshug/client";
import {
  createLocalCapshugClient,
  type LocalCapshugClient,
  type LocalCapshugClientOptions,
} from "@capshug/client/local";
import { translator, type Locale } from "@capshug/i18n";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { capshugDevTools } from "../development-tools.ts";
import { createAppQueryClient } from "../features/paywall/refusal.ts";
import { listenForReminders } from "../features/reminders/listen.ts";
import { createAnalytics } from "../integrations/analytics/events.ts";
import { createLocalFirstRun } from "../integrations/first-run/local.ts";
import {
  createLocalNotifications,
  type LocalNotificationsOptions,
} from "../integrations/notifications/local.ts";
import { createLocalPhotos } from "../integrations/photo-picker/local.ts";
import { IntegrationsProvider } from "../integrations/provider.ts";
import { createLocalPurchases } from "../integrations/purchases/local.tsx";
import { createLocalSharing } from "../integrations/share/local.ts";
import { LanguageProvider } from "../ui/index.ts";

export function useTestScreen() {
  const { render } = useScreenRoot();

  async function show(
    screen: ReactNode,
    {
      locale = "en",
      before,
      speech: speechOptions,
      onboarded = true,
      devTools = false,
      notifications: notificationOptions,
      ...options
    }: Partial<LocalCapshugClientOptions> & {
      locale?: Locale;
      onboarded?: boolean;
      devTools?: boolean;
      notifications?: LocalNotificationsOptions;
      before?: (client: LocalCapshugClient) => Promise<unknown>;
      speech?: LocalSpeechOptions;
    } = {},
  ) {
    let made = 0;
    const newId = () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`;
    const client = createLocalCapshugClient({ newId, ...options });
    await before?.(client);
    const analytics = createLocalAnalytics(createAnalytics);
    const speech = createLocalSpeech(speechOptions);
    const photos = createLocalPhotos();
    const sharing = createLocalSharing();
    const purchases = createLocalPurchases({ locale, onBought: client.subscribe });
    const firstRun = createLocalFirstRun({ onboarded });
    const notifications = createLocalNotifications(notificationOptions);
    const reporting = createLocalErrorReporting(errorContextSchema).reporting;
    const queryClient = createAppQueryClient(client);
    const integrations = {
      analytics: analytics.analytics,
      reporting,
      speech: speech.speech,
      photos: photos.photos,
      sharing: sharing.sharing,
      purchases: purchases.purchases,
      firstRun: firstRun.firstRun,
      notifications: notifications.notifications,
      devTools: devTools ? capshugDevTools(() => client, firstRun.firstRun) : undefined,
    };
    listenForReminders({
      notifications: notifications.notifications,
      client,
      queryClient,
      t: translator(locale),
      ready: Promise.resolve(),
      reporting,
    });
    render(
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <CapshugClientProvider client={client}>
            <QueryClientProvider client={queryClient}>{screen}</QueryClientProvider>
          </CapshugClientProvider>
        </IntegrationsProvider>
      </LanguageProvider>,
    );
    return {
      client,
      analytics,
      speech,
      photos,
      shared: sharing.shared,
      purchases,
      firstRun,
      notifications,
    };
  }

  return { show, leave: () => render(null) };
}

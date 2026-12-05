import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { createLocalSpeech, type LocalSpeechOptions } from "@quintal/integrations/speech/local";
import { CapshugClientProvider, createCapshugQueryClient } from "@capshug/client";
import {
  createLocalCapshugClient,
  type LocalCapshugClient,
  type LocalCapshugClientOptions,
} from "@capshug/client/local";
import type { Locale } from "@capshug/i18n";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { createAnalytics } from "../integrations/analytics/events.ts";
import { createLocalPhotos } from "../integrations/photo-picker/local.ts";
import { IntegrationsProvider } from "../integrations/provider.ts";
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
      ...options
    }: Partial<LocalCapshugClientOptions> & {
      locale?: Locale;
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
    const integrations = {
      analytics: analytics.analytics,
      reporting: createLocalErrorReporting(errorContextSchema).reporting,
      speech: speech.speech,
      photos: photos.photos,
      sharing: sharing.sharing,
    };
    render(
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <CapshugClientProvider client={client}>
            <QueryClientProvider client={createCapshugQueryClient(client)}>
              {screen}
            </QueryClientProvider>
          </CapshugClientProvider>
        </IntegrationsProvider>
      </LanguageProvider>,
    );
    return { client, analytics, speech, photos, shared: sharing.shared };
  }

  return { show, leave: () => render(null) };
}

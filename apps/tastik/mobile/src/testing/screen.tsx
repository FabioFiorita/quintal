import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { createLocalStoreReview } from "@quintal/integrations/review/local";
import { createLocalSpeech, type LocalSpeechOptions } from "@quintal/integrations/speech/local";
import {
  createLocalNativeSignIn,
  type LocalNativeSignInOptions,
} from "@quintal/auth/native-sign-in/local";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { aiChoiceOnDevice, type AiChoice } from "@quintal/ai/client";
import { importOnDevice } from "@quintal/import/client";
import { createLocalOldAppData, noOldApp, type OldAppFixture } from "@quintal/import/device/local";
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
import { AskForReview } from "../features/review-prompt/ask-for-review.tsx";
import { createAnalytics } from "../integrations/analytics/events.ts";
import { createLocalFiles } from "../integrations/files/local.ts";
import { createLocalHaptics } from "../integrations/haptics/local.ts";
import { IntegrationsProvider } from "../integrations/provider.ts";
import { createLocalPurchases } from "@quintal/subscriptions/mobile/purchases/local";
import { localPaywallLabels } from "../integrations/purchases/local.ts";
import { startReviewPrompt } from "../integrations/review/prompt.ts";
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
      nativeSignIn: nativeSignInOptions,
      aiChoice = { enabled: true, consented: true },
      oldApp = noOldApp,
      ...options
    }: Omit<LocalTastikClientOptions, "signedIn"> & {
      locale?: Locale;
      devTools?: boolean;
      nativeSignIn?: LocalNativeSignInOptions;
      aiChoice?: AiChoice;
      oldApp?: OldAppFixture;
      signedOut?: boolean;
      speech?: LocalSpeechOptions;
      before?: (client: LocalClient) => Promise<void>;
    } = {},
  ) {
    const client = createLocalTastikClient({ ...options, signedIn: true });
    await before?.(client);
    if (signedOut) await client.signOut();
    const analytics = createLocalAnalytics(createAnalytics);
    const purchases = createLocalPurchases({
      labels: localPaywallLabels(locale),
      onBought: client.subscribe,
    });
    const files = createLocalFiles();
    const speech = createLocalSpeech(speechOptions);
    const onboarding = onboardingOnDevice(memoryStorage(), tastikOnboarding);
    const deviceAiChoice = aiChoiceOnDevice(memoryStorage());
    if (aiChoice.consented) await deviceAiChoice.allow();
    if (!aiChoice.enabled) await deviceAiChoice.setEnabled(false);
    const storeReview = createLocalStoreReview();
    const clock = { today: new Date() };
    const prompt = startReviewPrompt(storeReview.review, memoryStorage(), () => clock.today);
    const review = { actions: 0, recorded: Promise.resolve() };
    const nativeSignIn = createLocalNativeSignIn(nativeSignInOptions);
    const oldAppData = createLocalOldAppData(oldApp);
    const importDevice = importOnDevice(memoryStorage(), "tastik");
    const integrations = {
      oldAppData: oldAppData.data,
      importDevice,
      nativeSignIn: nativeSignIn.nativeSignIn,
      onboarding,
      aiChoice: deviceAiChoice,
      speech: speech.speech,
      analytics: analytics.analytics,
      reporting: createLocalErrorReporting(errorContextSchema).reporting,
      haptics: createLocalHaptics().haptics,
      files: files.files,
      purchases: purchases.purchases,
      reviewPrompt: {
        recordAction() {
          review.actions += 1;
          review.recorded = prompt.recordAction();
          return review.recorded;
        },
      },
      devTools: devTools ? tastikDevTools(() => client, onboarding) : undefined,
    };
    render(
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <TastikClientProvider client={client}>
            <QueryClientProvider client={createTastikQueryClient(client)}>
              <OpenPaywallOnRefusal />
              <AskForReview />
              {screen}
            </QueryClientProvider>
          </TastikClientProvider>
        </IntegrationsProvider>
      </LanguageProvider>,
    );
    return {
      client,
      analytics,
      nativeSignIn,
      purchases,
      files,
      speech,
      onboarding,
      aiChoice: deviceAiChoice,
      oldAppData,
      importDevice,
      review: {
        clock,
        requests: storeReview.requests,
        actions: () => review.actions,
        recorded: () => review.recorded,
      },
    };
  }

  return { show };
}

export function FirstList({ screen }: { screen: (listId: string) => ReactNode }) {
  const listId = useLists().data?.[0]?.id;
  return listId === undefined ? null : screen(listId);
}

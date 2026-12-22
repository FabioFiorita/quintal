import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { unpromptedImportEvents } from "@quintal/import/contracts";
import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { screenAnalytics } from "@quintal/mobile-testing/analytics";
import { createLocalStoreReview } from "@quintal/integrations/review/local";
import { createLocalSpeech, type LocalSpeechOptions } from "@quintal/integrations/speech/local";
import {
  createLocalNativeSignIn,
  type LocalNativeSignInOptions,
} from "@quintal/auth/native-sign-in/local";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { type AiChoice } from "@quintal/ai/client";
import { importOnDevice } from "@quintal/import/client";
import { createLocalOldAppData, noOldApp, type OldAppFixture } from "@quintal/import/device/local";
import {
  forgetJourneyOnSignOut,
  memoryStorage,
  onboardingOnDevice,
} from "@quintal/onboarding/client";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import {
  createTastikQueryClient,
  aiChoices,
  sessionQueryOptions,
  starterListOnDevice,
  tastikOnboarding,
  TastikClientProvider,
  useLists,
  useSession,
} from "@tastik/client";
import { createLocalTastikClient, type LocalTastikClientOptions } from "@tastik/client/local";
import type { CreateStarterList } from "@tastik/contracts";
import type { Locale } from "@tastik/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { tastikDevTools } from "../development-tools.ts";
import { EntryGate } from "../features/paywall/entry-gate.tsx";
import { OpenPaywallOnRefusal } from "../features/paywall/open-on-refusal.tsx";
import { AskForReview } from "../features/review-prompt/ask-for-review.tsx";
import { createAnalytics } from "../integrations/analytics/events.ts";
import { createLocalFiles } from "../integrations/files/local.ts";
import { createLocalHaptics } from "@quintal/integrations/haptics/local";
import { IntegrationsProvider } from "../integrations/provider.ts";
import { createLocalPurchases } from "@quintal/subscriptions/mobile/purchases/local";
import { localPaywallLabels } from "../integrations/purchases/local.ts";
import { startReviewPrompt } from "../integrations/review/prompt.ts";
import { LanguageProvider } from "../ui/index.ts";

type LocalClient = ReturnType<typeof createLocalTastikClient>;

function DecidedEntry({ children }: { children: ReactNode }) {
  const session = useSession();
  if (session.isPending) return session.fetchStatus === "paused" ? children : null;
  return (
    <EntryGate
      signedIn={session.data != null}
      verified={session.data?.account.emailVerified === true}
    >
      {() => children}
    </EntryGate>
  );
}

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
      onboardingLeftAt,
      starterListLeft,
      ...options
    }: Omit<LocalTastikClientOptions, "signedIn"> & {
      locale?: Locale;
      onboardingLeftAt?: SavedJourney;
      starterListLeft?: CreateStarterList;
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
    const analytics = screenAnalytics(
      createLocalAnalytics(createAnalytics),
      unpromptedImportEvents,
    );
    const purchases = createLocalPurchases({
      labels: localPaywallLabels(locale),
      onBought: client.subscribe,
    });
    const files = createLocalFiles();
    const speech = createLocalSpeech(speechOptions);
    const onboarding = onboardingOnDevice(memoryStorage(), tastikOnboarding);
    if (onboardingLeftAt) await onboarding.save(onboardingLeftAt);
    const starterList = starterListOnDevice(memoryStorage());
    if (starterListLeft) await starterList.save(starterListLeft);
    const choices = aiChoices(memoryStorage());
    const deviceAiChoice = choices((await client.session())?.account.id ?? "");
    if (aiChoice.consented) await deviceAiChoice.allow();
    if (!aiChoice.enabled) await deviceAiChoice.setEnabled(false);
    const storeReview = createLocalStoreReview();
    const clock = { today: new Date() };
    const prompt = startReviewPrompt(storeReview.review, memoryStorage(), () => clock.today);
    const review = { actions: 0, recorded: Promise.resolve() };
    const nativeSignIn = createLocalNativeSignIn(nativeSignInOptions);
    const errors = createLocalErrorReporting(errorContextSchema);
    const oldAppData = createLocalOldAppData(oldApp);
    const importDevice = importOnDevice(memoryStorage(), "tastik");
    const integrations = {
      oldAppData: oldAppData.data,
      importDevice,
      nativeSignIn: nativeSignIn.nativeSignIn,
      onboarding,
      starterList,
      aiChoice: choices,
      speech: speech.speech,
      analytics: analytics.analytics,
      reporting: errors.reporting,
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
    const queryClient = createTastikQueryClient(client);
    const { queries } = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({ queries: { ...queries, retry: false } });
    forgetJourneyOnSignOut(queryClient, sessionQueryOptions(client).queryKey, onboarding);
    forgetJourneyOnSignOut(queryClient, sessionQueryOptions(client).queryKey, starterList);
    render(
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <TastikClientProvider client={client}>
            <QueryClientProvider client={queryClient}>
              <OpenPaywallOnRefusal />
              <AskForReview />
              <DecidedEntry>{screen}</DecidedEntry>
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
      errors,
      onboarding,
      starterList,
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

import { AskForReview } from "@quintal/phone";
import { IntegrationsProvider } from "@quintal/phone/integrations";
import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { unpromptedImportEvents } from "@quintal/import/contracts";
import { createLocalAnalytics } from "@quintal/integrations/analytics/local";
import { screenAnalytics } from "@quintal/mobile-testing/analytics";
import { createReviewPrompt } from "@quintal/integrations/review";
import { createLocalStoreReview } from "@quintal/integrations/review/local";
import { createLocalSpeech, type LocalSpeechOptions } from "@quintal/integrations/speech/local";
import {
  createLocalNativeSignIn,
  type LocalNativeSignInOptions,
} from "@quintal/auth/native-sign-in/local";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { aiChoices, type AiChoice } from "@quintal/ai/client";
import { importOnDevice } from "@quintal/import/client";
import { memoryStorage } from "@quintal/api/client/local";
import { createLocalOldAppData, noOldApp, type OldAppFixture } from "@quintal/import/device/local";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import {
  sessionQueryOptions,
  firstRunOnDevice,
  TastikClientProvider,
  useLists,
  isListWork,
  RecordAiUsed,
  useSession,
} from "@tastik/client";
import {
  anotherPerson,
  openTastikSandbox,
  type TastikPerson,
  type TastikSandbox,
} from "@tastik/client/sandbox";
import type { CreateStarterList } from "@tastik/contracts";
import { pricing, type Locale } from "@tastik/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { EntryGate } from "../features/paywall/entry-gate.tsx";
import { createAppQueryClient } from "../features/paywall/query-client.ts";
import { eventSchemas } from "../integrations/analytics/events.ts";
import { createLocalFiles } from "../integrations/files/local.ts";
import { createLocalHaptics } from "@quintal/integrations/haptics/local";
import { createLocalPurchases } from "@quintal/subscriptions/mobile/purchases/local";
import { reviewRule } from "../integrations/review.ts";
import { LanguageProvider } from "../ui/index.ts";

function DecidedEntry({ children }: { children: ReactNode }) {
  const session = useSession();
  if (session.isPending) return session.fetchStatus === "paused" ? children : null;
  return <EntryGate account={session.data?.account}>{() => children}</EntryGate>;
}

let made = 0;

export const thisPage = {
  host: location.origin,
  newId: () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`,
};

export function useTestScreen() {
  const { render } = useScreenRoot();

  async function show(
    screen: ReactNode,
    {
      locale = "en",
      signedOut = false,
      before,
      speech: speechOptions = {},
      nativeSignIn: nativeSignInOptions,
      aiChoice = { enabled: true, consented: true },
      oldApp = noOldApp,
      onboardingLeftAt,
      starterListLeft,
      world,
      now,
      ...person
    }: Omit<TastikPerson, "signedIn"> & {
      world?: TastikSandbox;
      now?: () => string;
      locale?: Locale;
      onboardingLeftAt?: SavedJourney;
      starterListLeft?: CreateStarterList;
      nativeSignIn?: LocalNativeSignInOptions;
      aiChoice?: AiChoice;
      oldApp?: OldAppFixture;
      signedOut?: boolean;
      speech?: LocalSpeechOptions;
      before?: (client: TastikSandbox) => Promise<unknown>;
    } = {},
  ) {
    const client = world
      ? await anotherPerson(world, person)
      : await openTastikSandbox({ ...thisPage, ...person, now });
    await before?.(client);
    if (signedOut) await client.signOut();
    const analytics = screenAnalytics(createLocalAnalytics(eventSchemas), unpromptedImportEvents);
    const purchases = createLocalPurchases({
      prices: pricing(locale),
      onBought: client.subscribe,
    });
    const files = createLocalFiles();
    const speech = createLocalSpeech(speechOptions);
    const firstRun = firstRunOnDevice(memoryStorage());
    const { onboarding, starterList } = firstRun;
    if (onboardingLeftAt) await onboarding.save(onboardingLeftAt);
    if (starterListLeft) await starterList.save(starterListLeft);
    const choices = aiChoices(memoryStorage());
    const deviceAiChoice = choices((await client.session())?.account.id);
    if (aiChoice.consented) await deviceAiChoice.allow();
    if (!aiChoice.enabled) await deviceAiChoice.setEnabled(false);
    const storeReview = createLocalStoreReview();
    const clock = { today: new Date() };
    const prompt = createReviewPrompt({
      review: storeReview.review,
      storage: memoryStorage(),
      rule: reviewRule,
      now: () => clock.today,
    });
    const review = { actions: 0, recorded: Promise.resolve() };
    const nativeSignIn = createLocalNativeSignIn({
      sign: client.idToken,
      ...nativeSignInOptions,
    });
    const errors = createLocalErrorReporting(errorContextSchema);
    const oldAppData = createLocalOldAppData(oldApp);
    const importDevice = importOnDevice(memoryStorage(), "tastik");
    const integrations = {
      oldAppData: oldAppData.data,
      importDevice,
      nativeSignIn: nativeSignIn.nativeSignIn,
      ...firstRun,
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
    };
    const queryClient = createAppQueryClient(client);
    const { queries } = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({ queries: { ...queries, retry: false } });
    firstRun.forgetOnSignOut(queryClient, sessionQueryOptions(client).queryKey);
    render(
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <TastikClientProvider client={client}>
            <QueryClientProvider client={queryClient}>
              <AskForReview counts={isListWork} />
              <RecordAiUsed analytics={analytics.analytics} />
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

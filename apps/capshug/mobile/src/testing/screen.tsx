import { importOnDevice } from "@quintal/import/client";
import { createLocalOldAppData, noOldApp, type OldAppFixture } from "@quintal/import/device/local";
import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { createLocalHaptics } from "@quintal/integrations/haptics/local";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { unpromptedImportEvents } from "@quintal/import/contracts";
import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { screenAnalytics } from "@quintal/mobile-testing/analytics";
import { createLocalStoreReview } from "@quintal/integrations/review/local";
import { createLocalSpeech, type LocalSpeechOptions } from "@quintal/integrations/speech/local";
import {
  CapshugClientProvider,
  firstMedicineOnDevice,
  sessionQueryOptions,
  useSession,
  type FirstMedicine,
} from "@capshug/client";
import {
  createLocalCapshugClient,
  type LocalCapshugClient,
  type LocalCapshugClientOptions,
} from "@capshug/client/local";
import { translator, type Locale } from "@capshug/i18n";
import {
  createLocalNativeSignIn,
  type LocalNativeSignInOptions,
} from "@quintal/auth/native-sign-in/local";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { aiChoices, type AiChoice } from "@quintal/ai/client";
import {
  forgetJourneyOnSignOut,
  memoryStorage,
  onboardingOnDevice,
  type DeviceStorage,
} from "@quintal/onboarding/client";
import type { SavedJourney } from "@quintal/onboarding/contracts";
import { focusManager, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { capshugDevTools } from "../development-tools.ts";
import { EntryGate } from "../features/paywall/entry-gate.tsx";
import { createAppQueryClient } from "../features/paywall/refusal.ts";
import { listenForReminders } from "../features/reminders/listen.ts";
import { RecordMedicineAdded } from "../features/add-medicine/record-medicine-added.tsx";
import { RecordDosesTaken } from "../features/doses-taken/record-doses-taken.tsx";
import { ChosenPersonProvider } from "../features/people/chosen.tsx";
import { AskForReview } from "../features/review-prompt/ask-for-review.tsx";
import { createAnalytics } from "../integrations/analytics/events.ts";
import { firstRunFlow } from "../features/onboarding/flow.ts";
import {
  createLocalNotifications,
  type LocalNotificationsOptions,
} from "../integrations/notifications/local.ts";
import { createLocalAlarmClock } from "@quintal/apple/local";
import { keepAlarmsCurrent } from "../features/alarms/keep-current.ts";
import { createLocalPhotos } from "../integrations/photo-picker/local.ts";
import { IntegrationsProvider } from "../integrations/provider.ts";
import { createLocalPurchases } from "@quintal/subscriptions/mobile/purchases/local";
import { localPaywallLabels } from "../integrations/purchases/local.ts";
import { startReviewPrompt } from "../integrations/review/prompt.ts";
import { createLocalSharing } from "../integrations/share/local.ts";
import { LanguageProvider } from "../ui/index.ts";

function DecidedEntry({ children }: { children: ReactNode }) {
  const session = useSession();
  if (session.isPending) return session.fetchStatus === "paused" ? children : null;
  return (
    <EntryGate
      account={session.data?.account.id}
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
      before,
      speech: speechOptions,
      onboardingLeftAt,
      firstMedicineKept,
      aiChoice = { enabled: true, consented: true },
      devTools = false,
      nativeSignIn: nativeSignInOptions,
      notifications: notificationOptions,
      alarms: alarmOptions = { access: "unsupported" },
      oldApp = noOldApp,
      storeHoldsPurchase = false,
      phone = memoryStorage(),
      ...options
    }: Partial<LocalCapshugClientOptions> & {
      locale?: Locale;
      onboardingLeftAt?: SavedJourney;
      firstMedicineKept?: FirstMedicine;
      aiChoice?: AiChoice;
      devTools?: boolean;
      nativeSignIn?: LocalNativeSignInOptions;
      notifications?: LocalNotificationsOptions;
      alarms?: Parameters<typeof createLocalAlarmClock>[0];
      oldApp?: OldAppFixture;
      storeHoldsPurchase?: boolean;
      phone?: DeviceStorage;
      before?: (client: LocalCapshugClient) => Promise<unknown>;
      speech?: LocalSpeechOptions;
    } = {},
  ) {
    let made = 0;
    const newId = () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`;
    const client = createLocalCapshugClient({ newId, ...options });
    await before?.(client);
    const analytics = screenAnalytics(
      createLocalAnalytics(createAnalytics),
      unpromptedImportEvents,
    );
    const haptics = createLocalHaptics();
    const speech = createLocalSpeech(speechOptions);
    const photos = createLocalPhotos();
    const sharing = createLocalSharing();
    const purchases = createLocalPurchases({
      labels: localPaywallLabels(locale),
      onBought: client.subscribe,
    });
    const onboarding = onboardingOnDevice(memoryStorage(), firstRunFlow);
    if (onboardingLeftAt) await onboarding.save(onboardingLeftAt);
    const firstMedicine = firstMedicineOnDevice(memoryStorage());
    if (firstMedicineKept) await firstMedicine.save(firstMedicineKept);
    const choices = aiChoices(phone);
    const accountAiChoice = choices((await client.session())?.account.id);
    if (aiChoice.consented) await accountAiChoice.allow();
    if (!aiChoice.enabled) await accountAiChoice.setEnabled(false);
    const notifications = createLocalNotifications(notificationOptions);
    const alarms = createLocalAlarmClock(alarmOptions);
    const oldAppData = createLocalOldAppData(oldApp);
    const importDevice = importOnDevice(phone, "capshug");
    if (storeHoldsPurchase) purchases.storeHoldsPurchase();
    const errorReporting = createLocalErrorReporting(errorContextSchema);
    const reporting = errorReporting.reporting;
    const queryClient = createAppQueryClient(client);
    const { queries } = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({ queries: { ...queries, retry: false } });
    forgetJourneyOnSignOut(queryClient, sessionQueryOptions(client).queryKey, onboarding);
    forgetJourneyOnSignOut(queryClient, sessionQueryOptions(client).queryKey, firstMedicine);
    const storeReview = createLocalStoreReview();
    const clock = { today: new Date() };
    const prompt = startReviewPrompt(storeReview.review, memoryStorage(), () => clock.today);
    const review = { actions: 0, recorded: Promise.resolve() };
    const nativeSignIn = createLocalNativeSignIn(nativeSignInOptions);
    const integrations = {
      nativeSignIn: nativeSignIn.nativeSignIn,
      analytics: analytics.analytics,
      reporting,
      haptics: haptics.haptics,
      speech: speech.speech,
      photos: photos.photos,
      sharing: sharing.sharing,
      purchases: purchases.purchases,
      onboarding,
      firstMedicine,
      aiChoice: choices,
      notifications: notifications.notifications,
      alarms: alarms.clock,
      oldAppData: oldAppData.data,
      importDevice,
      reviewPrompt: {
        recordAction() {
          review.actions += 1;
          review.recorded = prompt.recordAction();
          return review.recorded;
        },
      },
      devTools: devTools ? capshugDevTools(() => client, onboarding, firstMedicine) : undefined,
    };
    const switched: string[][] = [];
    keepAlarmsCurrent({
      clock: alarms.clock,
      preserveOld: () => notifications.notifications.hasOldAppReminders(),
      client,
      queryClient,
      t: translator(locale),
      deviceId: () => notifications.notifications.deviceId(),
      ready: Promise.resolve(),
      reporting,
      appReturns: (onReturn) =>
        focusManager.subscribe((focused) => {
          if (focused) onReturn();
        }),
      onSwitchedToNotifications: (names) => switched.push([...names]),
    });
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
            <QueryClientProvider client={queryClient}>
              <AskForReview />
              <RecordDosesTaken />
              <RecordMedicineAdded />
              <ChosenPersonProvider>
                <DecidedEntry>{screen}</DecidedEntry>
              </ChosenPersonProvider>
            </QueryClientProvider>
          </CapshugClientProvider>
        </IntegrationsProvider>
      </LanguageProvider>,
    );
    return {
      client,
      analytics,
      nativeSignIn,
      haptics: haptics.read,
      speech,
      photos,
      shared: sharing.shared,
      purchases,
      onboarding,
      firstMedicine,
      aiChoice: accountAiChoice,
      notifications,
      alarms: { ...alarms, switched: () => switched },
      oldAppData,
      importDevice,
      reported: errorReporting.read,
      review: {
        clock,
        requests: storeReview.requests,
        actions: () => review.actions,
        recorded: () => review.recorded,
      },
    };
  }

  return { show, leave: () => render(null) };
}

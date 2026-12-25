import "../ui/theme.css";
import { followNetwork, restoreOffline } from "@quintal/api/mobile";
import { MenuTapGuard } from "@quintal/apple/mobile/menu-tap-guard";
import { pickLocale } from "@quintal/i18n/locales";
import { reportUncaughtErrors } from "@quintal/integrations/mobile";
import {
  CapshugClientProvider,
  keepOffline,
  sessionQueryOptions,
  useSession,
} from "@capshug/client";
import { doseVerb } from "@capshug/contracts";
import { forgetJourneyOnSignOut } from "@quintal/onboarding/client";
import { translator } from "@capshug/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import { router, Stack, type ErrorBoundaryProps } from "expo-router";
import { Suspense, use, type ReactNode } from "react";
import { problemMessage } from "../features/account/problems.ts";
import { onboardingRoute } from "../features/onboarding/route.ts";
import { EntryGate } from "../features/paywall/entry-gate.tsx";
import { createAppQueryClient } from "../features/paywall/refusal.ts";
import { listenForReminders } from "../features/reminders/listen.ts";
import { RecordMedicineAdded } from "../features/add-medicine/record-medicine-added.tsx";
import { RecordDosesTaken } from "../features/doses-taken/record-doses-taken.tsx";
import { AskForReview } from "../features/review-prompt/ask-for-review.tsx";
import { ChosenPersonProvider } from "../features/people/chosen.tsx";
import { OpenRequestedPages } from "../features/spotlight/open-requested-pages.tsx";
import { UnexpectedErrorScreen } from "../features/unexpected-error/screen.tsx";
import { UpdateRequiredScreen } from "../features/update-required/screen.tsx";
import { startAlarms } from "../features/alarms/start.ts";
import { startWidgets } from "../features/widgets/start.ts";
import { IntegrationsProvider, useIntegrations } from "../integrations/provider.ts";
import { startIntegrations } from "../integrations/startup.ts";
import { startClient } from "../server.ts";
import { headingFont } from "../ui/font.ts";
import {
  AppRoot,
  ErrorState,
  KeepFirstScreenUnder,
  LanguageProvider,
  Loading,
  paywallRoute,
  refetchWhenAppReturns,
  useLanguage,
  useSheets,
  useStackOptions,
} from "../ui/index.ts";

export const unstable_settings = { anchor: "(tabs)" };

const sheetsOverFirstScreen = ["/account"] as const;

const locale = pickLocale(getLocales().map(({ languageTag }) => languageTag));
const integrations = startIntegrations(locale);
reportUncaughtErrors(integrations.reporting);
refetchWhenAppReturns();
followNetwork();
const { client, server, keepsData, versionGate } = startClient(
  () => integrations.notifications.deviceId(),
  locale,
);
const queryClient = createAppQueryClient(client);
forgetJourneyOnSignOut(queryClient, sessionQueryOptions(client).queryKey, integrations.onboarding);
forgetJourneyOnSignOut(
  queryClient,
  sessionQueryOptions(client).queryKey,
  integrations.firstMedicine,
);
const restored = restoreOffline(queryClient, keepsData ? keepOffline : undefined);
listenForReminders({
  notifications: integrations.notifications,
  client,
  queryClient,
  t: translator(locale),
  ready: restored,
  reporting: integrations.reporting,
});
startWidgets({ client, queryClient, server, ready: restored, reporting: integrations.reporting });
startAlarms({
  alarms: integrations.alarms,
  notifications: integrations.notifications,
  client,
  queryClient,
  t: translator(locale),
  ready: restored,
  reporting: integrations.reporting,
});

function routeName(path: string) {
  return path === "/" ? "(tabs)" : path.slice(1);
}

function Navigator() {
  use(restored);
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const session = useSession();
  const verified = session.data?.account.emailVerified === true;
  const screenOptions = useStackOptions({ headingFont });
  const { screenLayout, sheet } = useSheets({ closeLabel: t("medicines.close") });
  if (session.isPending) return <Loading label={t("app.title")} />;
  if (session.isError && session.data === undefined) {
    return (
      <ErrorState
        title={problemMessage(t, session.error)}
        retryLabel={t("app.retry")}
        onRetry={() => void session.refetch()}
      />
    );
  }
  return (
    <EntryGate account={session.data?.account.id} verified={verified}>
      {({
        signsIn,
        confirmsEmail,
        ready,
        welcomes,
        reads,
        firstScreen,
        opensAddMedicine,
        openedAddMedicine,
      }) => (
        <>
          <KeepFirstScreenUnder
            sheets={sheetsOverFirstScreen}
            firstScreen={firstScreen}
            allowed={ready}
          />
          {reads ? <OpenRequestedPages /> : null}
          <Stack screenOptions={screenOptions} screenLayout={screenLayout}>
            <Stack.Protected guard={signsIn} redirectTo={routeName(firstScreen)}>
              <Stack.Screen
                name="sign-in"
                options={{ title: t("signIn.title"), headerLargeTitleEnabled: false }}
                listeners={{ focus: () => analytics.screenViewed({ screen: "sign-in", locale }) }}
              />
              <Stack.Screen
                name="forgot-password"
                options={{ title: t("forgot.title"), headerLargeTitleEnabled: false }}
              />
              <Stack.Screen
                name="two-step-code"
                options={{ title: t("twoStep.title"), headerLargeTitleEnabled: false }}
              />
            </Stack.Protected>
            <Stack.Protected guard={confirmsEmail} redirectTo={routeName(firstScreen)}>
              <Stack.Screen
                name="verify-email"
                options={{ title: t("verifyEmail.title"), headerShown: false }}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "verify-email", locale }),
                }}
              />
            </Stack.Protected>
            <Stack.Protected guard={welcomes} redirectTo={routeName(firstScreen)}>
              <Stack.Screen
                name="onboarding"
                options={onboardingRoute}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "onboarding", locale }),
                }}
              />
              <Stack.Screen
                name="privacy"
                options={{ title: t("privacy.title"), headerLargeTitleEnabled: false }}
                listeners={{ focus: () => analytics.screenViewed({ screen: "privacy", locale }) }}
              />
            </Stack.Protected>

            <Stack.Protected guard={reads} redirectTo={routeName(firstScreen)}>
              <Stack.Screen
                name="(tabs)"
                options={{ headerShown: false, gestureEnabled: false, title: t("today.title") }}
                listeners={{
                  focus: () => {
                    if (!opensAddMedicine) return;
                    openedAddMedicine();
                    router.navigate("/medicines/add");
                  },
                }}
              />
              <Stack.Screen
                name="doses/[doseId]/taken"
                options={sheet(t("tookIt.title", { context: doseVerb() }), { height: "content" })}
                listeners={{ focus: () => analytics.screenViewed({ screen: "took-it", locale }) }}
              />
              <Stack.Screen
                name="medicines/add"
                options={{ ...sheet(t("medicineForm.newTitle")), headerShown: false }}
              />
              <Stack.Screen
                name="medicines/[medicineId]/edit"
                options={sheet(t("medicineForm.editTitle"))}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "edit-medicine", locale }),
                }}
              />
              <Stack.Screen
                name="medicines/[medicineId]/treatment-limit"
                options={sheet(t("courseEnd.title"), { height: "content" })}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "treatment-limit", locale }),
                }}
              />
              <Stack.Screen
                name="medicines/[medicineId]/pause"
                options={sheet(t("pause.title"), { height: "content" })}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "pause-until", locale }),
                }}
              />
              <Stack.Screen
                name="medicines/[medicineId]/refill"
                options={sheet(t("refill.title"))}
                listeners={{ focus: () => analytics.screenViewed({ screen: "refill", locale }) }}
              />
              <Stack.Screen
                name="medicines/[medicineId]/take"
                options={sheet(t("takeAsNeeded.title", { context: doseVerb() }), {
                  height: "content",
                })}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "take-as-needed", locale }),
                }}
              />
              <Stack.Screen
                name="medicines/[medicineId]/stock"
                options={sheet(t("correctStock.title"), { height: "content" })}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "correct-stock", locale }),
                }}
              />
              <Stack.Screen
                name="history/[date]/doses/[doseId]"
                options={sheet(t("editDose.title"))}
                listeners={{ focus: () => analytics.screenViewed({ screen: "edit-dose", locale }) }}
              />
              <Stack.Screen
                name="history/[date]/refills/[refillId]"
                options={sheet(t("editRefill.title"))}
                listeners={{
                  focus: () => analytics.screenViewed({ screen: "edit-refill", locale }),
                }}
              />
            </Stack.Protected>
            <Stack.Protected guard={ready} redirectTo={routeName(firstScreen)}>
              <Stack.Screen
                name="subscribe"
                options={(position) => paywallRoute(position, sheet(""))}
                listeners={{ focus: () => analytics.screenViewed({ screen: "paywall", locale }) }}
              />
              <Stack.Screen
                name="import"
                options={{ title: "", headerLargeTitleEnabled: false, gestureEnabled: false }}
                listeners={{ focus: () => analytics.screenViewed({ screen: "import", locale }) }}
              />
              <Stack.Screen
                name="account"
                options={{ ...sheet(t("settings.title")), headerShown: false }}
              />
            </Stack.Protected>
          </Stack>
        </>
      )}
    </EntryGate>
  );
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <AppRoot>
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <CapshugClientProvider client={client}>
            <QueryClientProvider client={queryClient}>
              <ChosenPersonProvider>{children}</ChosenPersonProvider>
            </QueryClientProvider>
          </CapshugClientProvider>
        </IntegrationsProvider>
      </LanguageProvider>
    </AppRoot>
  );
}

function Starting() {
  const { t } = useLanguage();
  return <Loading label={t("app.title")} />;
}

export default function RootLayout() {
  return (
    <Providers>
      <MenuTapGuard />
      <AskForReview />
      <RecordDosesTaken />
      <RecordMedicineAdded />
      <Suspense fallback={<Starting />}>
        <Navigator />
      </Suspense>
      <UpdateRequiredScreen gate={versionGate} />
    </Providers>
  );
}

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return (
    <Providers>
      <UnexpectedErrorScreen {...props} />
    </Providers>
  );
}

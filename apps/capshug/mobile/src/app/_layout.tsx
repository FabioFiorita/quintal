import "../ui/theme.css";
import { followNetwork, restoreOffline } from "@quintal/api/mobile";
import { reportUncaughtErrors } from "@quintal/integrations/mobile";
import { CapshugClientProvider, keepOffline, useSession } from "@capshug/client";
import { translator } from "@capshug/i18n";
import { QueryClientProvider } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { Suspense, use, type ReactNode } from "react";
import { problemMessage } from "../features/account/problems.ts";
import { EntryGate } from "../features/paywall/entry-gate.tsx";
import { createAppQueryClient } from "../features/paywall/refusal.ts";
import { listenForReminders } from "../features/reminders/listen.ts";
import { AskForReview } from "../features/review-prompt/ask-for-review.tsx";
import { IntegrationsProvider, useIntegrations } from "../integrations/provider.ts";
import { startIntegrations } from "../integrations/startup.ts";
import { startClient } from "../server.ts";
import { headingFont } from "../ui/font.ts";
import {
  AppRoot,
  ErrorState,
  LanguageProvider,
  Loading,
  pickLocale,
  refetchWhenAppReturns,
  useLanguage,
  useReportOnce,
  useStackOptions,
} from "../ui/index.ts";

export const unstable_settings = { initialRouteName: "(tabs)" };

const locale = pickLocale(getLocales().map(({ languageTag }) => languageTag));
const integrations = startIntegrations(locale);
reportUncaughtErrors(integrations.reporting);
refetchWhenAppReturns();
followNetwork();
const { client, keepsData } = startClient();
const queryClient = createAppQueryClient(client);
const restored = restoreOffline(queryClient, keepsData ? keepOffline : undefined);
const onboardedAtLaunch = integrations.firstRun.onboarded().catch(() => false);
listenForReminders({
  notifications: integrations.notifications,
  client,
  queryClient,
  t: translator(locale),
  ready: restored,
  reporting: integrations.reporting,
});

function Navigator() {
  use(restored);
  const onboarded = use(onboardedAtLaunch);
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const session = useSession();
  const signedIn = session.data != null;
  const verified = session.data?.account.emailVerified === true;
  const screenOptions = useStackOptions({ headingFont });
  if (session.isPending) return <Loading label={t("app.title")} />;
  if (session.isError) {
    return (
      <ErrorState
        title={problemMessage(t, session.error)}
        retryLabel={t("app.retry")}
        onRetry={() => void session.refetch()}
      />
    );
  }
  return (
    <EntryGate signedIn={signedIn} verified={verified} onboarded={onboarded}>
      {({ confirmsEmail, ready, lapsed, newcomer, reads, firstScreen }) => (
        <Stack screenOptions={screenOptions}>
          <Stack.Protected guard={!signedIn} redirectTo={firstScreen}>
            <Stack.Screen
              name="sign-in"
              options={{ title: t("signIn.title") }}
              listeners={{ focus: () => analytics.screenViewed({ screen: "sign-in", locale }) }}
            />
          </Stack.Protected>
          <Stack.Protected guard={confirmsEmail} redirectTo={firstScreen}>
            <Stack.Screen
              name="verify-email"
              options={{ title: t("verifyEmail.title") }}
              listeners={{
                focus: () => analytics.screenViewed({ screen: "verify-email", locale }),
              }}
            />
          </Stack.Protected>
          <Stack.Protected guard={newcomer && !onboarded} redirectTo={firstScreen}>
            <Stack.Screen
              name="onboarding"
              options={{ title: "", headerLargeTitle: false }}
              listeners={{ focus: () => analytics.screenViewed({ screen: "onboarding", locale }) }}
            />
          </Stack.Protected>
          <Stack.Protected guard={lapsed} redirectTo={firstScreen}>
            <Stack.Screen
              name="subscribe"
              options={{
                title: "",
                headerLargeTitle: false,
                presentation: newcomer ? "card" : "modal",
              }}
              listeners={{ focus: () => analytics.screenViewed({ screen: "paywall", locale }) }}
            />
          </Stack.Protected>
          <Stack.Protected guard={reads} redirectTo={firstScreen}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: t("today.title") }} />
            <Stack.Screen
              name="doses/[doseId]/taken"
              options={{ title: t("tookIt.title"), presentation: "modal", headerLargeTitle: false }}
              listeners={{ focus: () => analytics.screenViewed({ screen: "took-it", locale }) }}
            />
            <Stack.Screen
              name="medicines/add"
              options={{
                title: t("medicineForm.newTitle"),
                presentation: "modal",
                headerLargeTitle: false,
              }}
              listeners={{ focus: () => analytics.screenViewed({ screen: "ai-add", locale }) }}
            />
            <Stack.Screen
              name="medicines/new"
              options={{
                title: t("medicineForm.newTitle"),
                presentation: "modal",
                headerLargeTitle: false,
              }}
              listeners={{
                focus: () => analytics.screenViewed({ screen: "add-medicine", locale }),
              }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/edit"
              options={{
                title: t("medicineForm.editTitle"),
                presentation: "modal",
                headerLargeTitle: false,
              }}
              listeners={{
                focus: () => analytics.screenViewed({ screen: "edit-medicine", locale }),
              }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/treatment-limit"
              options={{
                title: t("courseEnd.title"),
                presentation: "modal",
                headerLargeTitle: false,
              }}
              listeners={{
                focus: () => analytics.screenViewed({ screen: "treatment-limit", locale }),
              }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/pause"
              options={{ title: t("pause.title"), presentation: "modal", headerLargeTitle: false }}
              listeners={{ focus: () => analytics.screenViewed({ screen: "pause-until", locale }) }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/refill"
              options={{ title: t("refill.title"), presentation: "modal", headerLargeTitle: false }}
              listeners={{ focus: () => analytics.screenViewed({ screen: "refill", locale }) }}
            />
            <Stack.Screen
              name="medicines/[medicineId]/stock"
              options={{
                title: t("correctStock.title"),
                presentation: "modal",
                headerLargeTitle: false,
              }}
              listeners={{
                focus: () => analytics.screenViewed({ screen: "correct-stock", locale }),
              }}
            />
            <Stack.Screen
              name="history/[date]/doses/[doseId]"
              options={{
                title: t("editDose.title"),
                presentation: "modal",
                headerLargeTitle: false,
              }}
              listeners={{ focus: () => analytics.screenViewed({ screen: "edit-dose", locale }) }}
            />
            <Stack.Screen
              name="history/[date]/refills/[refillId]"
              options={{
                title: t("editRefill.title"),
                presentation: "modal",
                headerLargeTitle: false,
              }}
              listeners={{ focus: () => analytics.screenViewed({ screen: "edit-refill", locale }) }}
            />
          </Stack.Protected>
          <Stack.Protected guard={ready} redirectTo={firstScreen}>
            <Stack.Screen
              name="account"
              options={{
                title: t("account.title"),
                presentation: "modal",
                headerLargeTitle: false,
              }}
              listeners={{ focus: () => analytics.screenViewed({ screen: "account", locale }) }}
            />
            <Stack.Screen
              name="archived-medicines"
              options={{
                title: t("archived.title"),
                presentation: "modal",
                headerLargeTitle: false,
              }}
              listeners={{
                focus: () => analytics.screenViewed({ screen: "archived-medicines", locale }),
              }}
            />
          </Stack.Protected>
          <Stack.Screen
            name="privacy"
            options={{ title: t("privacy.title"), presentation: "modal", headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "privacy", locale }) }}
          />
          <Stack.Screen
            name="terms"
            options={{ title: t("terms.title"), presentation: "modal", headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "terms", locale }) }}
          />
        </Stack>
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
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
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
      <AskForReview />
      <Suspense fallback={<Starting />}>
        <Navigator />
      </Suspense>
    </Providers>
  );
}

function ScreenError({ error, retry }: ErrorBoundaryProps) {
  const { t } = useLanguage();
  useReportOnce(error, (value) =>
    integrations.reporting.report(value, { where: "screen", fatal: false }),
  );
  return (
    <ErrorState
      title={t("app.unexpectedError")}
      retryLabel={t("app.retry")}
      onRetry={() => void retry()}
    />
  );
}

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return (
    <Providers>
      <ScreenError {...props} />
    </Providers>
  );
}

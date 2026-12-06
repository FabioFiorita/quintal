import "../ui/theme.css";
import { followNetwork, restoreOffline } from "@quintal/api/mobile";
import { reportUncaughtErrors } from "@quintal/integrations/mobile";
import {
  createTastikQueryClient,
  keepOffline,
  listsQueryOptions,
  subscriptionQueryOptions,
  TastikClientProvider,
  useSession,
} from "@tastik/client";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import { Suspense, use, type ReactNode } from "react";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { IntegrationsProvider, useIntegrations } from "../integrations/provider.ts";
import { startIntegrations } from "../integrations/startup.ts";
import { problemMessage } from "../features/lists/problems.ts";
import { useOnboardedOnDevice } from "../features/onboarding/device.ts";
import { entry } from "../features/paywall/entry.ts";
import { OpenPaywallOnRefusal } from "../features/paywall/open-on-refusal.tsx";
import { AskForReview } from "../features/review-prompt/ask-for-review.tsx";
import { startClient } from "../server.ts";
import { fontFamily } from "../ui/font.ts";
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

export const unstable_settings = { initialRouteName: "index" };

const locale = pickLocale(getLocales().map(({ languageTag }) => languageTag));
const integrations = startIntegrations(locale);
reportUncaughtErrors(integrations.reporting);
refetchWhenAppReturns();
followNetwork();
const { client, keepsData } = startClient();
const subscription = subscriptionQueryOptions(client);

const queryClient = createTastikQueryClient(client);
const restored = restoreOffline(queryClient, keepsData ? keepOffline : undefined);

function useEntry(signedIn: boolean, verified: boolean) {
  const ready = signedIn && verified;
  const subscribed = useQuery({ ...subscription, enabled: ready });
  const unsubscribed = ready && subscribed.data?.active === false;
  const lists = useQuery({ ...listsQueryOptions(client), enabled: unsubscribed });
  const onboarded = useOnboardedOnDevice();
  const checking =
    (subscribed.isPending && subscribed.fetchStatus === "fetching") ||
    (unsubscribed &&
      (onboarded.isPending || (lists.isPending && lists.fetchStatus === "fetching")));
  return {
    checking,
    ...entry({
      signedIn,
      verified,
      subscription: subscribed.data,
      lists: lists.data,
      onboarded: onboarded.data,
    }),
  };
}

function Navigator() {
  use(restored);
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const session = useSession();
  const signedIn = session.data != null;
  const verified = session.data?.account.emailVerified === true;
  const { checking, confirmsEmail, ready, reads, welcomes, firstScreen } = useEntry(
    signedIn,
    verified,
  );
  const screenOptions = useStackOptions({ headingFont: fontFamily });
  if (session.isPending || checking) return <Loading label={t("app.title")} />;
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
    <>
      <OpenPaywallOnRefusal />
      <AskForReview />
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
            listeners={{ focus: () => analytics.screenViewed({ screen: "verify-email", locale }) }}
          />
        </Stack.Protected>
        <Stack.Protected guard={welcomes} redirectTo={firstScreen}>
          <Stack.Screen
            name="welcome"
            options={{ title: "", headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "onboarding", locale }) }}
          />
        </Stack.Protected>
        <Stack.Protected guard={reads} redirectTo={firstScreen}>
          <Stack.Screen
            name="index"
            options={{ title: t("lists.title") }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "lists", locale }) }}
          />
          <Stack.Screen
            name="lists/[listId]/index"
            options={{ title: "", headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "list", locale }) }}
          />
          <Stack.Screen
            name="search"
            options={{ title: t("search.title"), headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "search", locale }) }}
          />
          <Stack.Screen
            name="new-list"
            options={{ title: t("lists.new"), presentation: "modal", headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "new-list", locale }) }}
          />
          <Stack.Screen
            name="lists/[listId]/edit"
            options={{ title: t("editList.title"), presentation: "modal", headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "edit-list", locale }) }}
          />
          <Stack.Screen
            name="lists/[listId]/tags"
            options={{ title: t("tags.title"), headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "tags", locale }) }}
          />
          <Stack.Screen
            name="lists/[listId]/new-item"
            options={{
              title: t("editItem.newTitle"),
              presentation: "modal",
              headerLargeTitle: false,
            }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "new-item", locale }) }}
          />
          <Stack.Screen
            name="lists/[listId]/items/[itemId]"
            options={{ title: t("editItem.title"), presentation: "modal", headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "edit-item", locale }) }}
          />
        </Stack.Protected>
        <Stack.Protected guard={ready} redirectTo={firstScreen}>
          <Stack.Screen
            name="subscribe"
            options={{ title: "", headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "paywall", locale }) }}
          />
          <Stack.Screen
            name="account"
            options={{ title: t("account.title"), presentation: "modal", headerLargeTitle: false }}
            listeners={{ focus: () => analytics.screenViewed({ screen: "account", locale }) }}
          />
        </Stack.Protected>
      </Stack>
    </>
  );
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <AppRoot>
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>
          <TastikClientProvider client={client}>
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
          </TastikClientProvider>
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

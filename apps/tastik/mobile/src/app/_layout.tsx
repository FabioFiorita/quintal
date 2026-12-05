import "../ui/theme.css";
import { followNetwork, restoreOffline } from "@quintal/api/mobile";
import { reportUncaughtErrors } from "@quintal/integrations/mobile";
import {
  createTastikQueryClient,
  keepOffline,
  listsQueryOptions,
  opensOnOnboarding,
  subscriptionQueryOptions,
  TastikApiError,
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

function recheckSubscription(error: unknown) {
  if (error instanceof TastikApiError && error.body.error === "subscription_required") {
    void queryClient.invalidateQueries({ queryKey: subscription.queryKey });
  }
}

const queryClient = createTastikQueryClient(client, { onError: recheckSubscription });
const restored = restoreOffline(queryClient, keepsData ? keepOffline : undefined);

function Navigator() {
  use(restored);
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const session = useSession();
  const signedIn = session.data != null;
  const subscribed = useQuery({ ...subscription, enabled: signedIn });
  const unsubscribed = signedIn && subscribed.data?.active === false;
  const lists = useQuery({ ...listsQueryOptions(client), enabled: unsubscribed });
  const onboarded = useOnboardedOnDevice();
  const screenOptions = useStackOptions({ headingFont: fontFamily });
  const choosingFirstScreen =
    unsubscribed && (onboarded.isPending || (lists.isPending && lists.fetchStatus === "fetching"));
  if (session.isPending || choosingFirstScreen) return <Loading label={t("app.title")} />;
  if (session.isError) {
    return (
      <ErrorState
        title={problemMessage(t, session.error)}
        retryLabel={t("app.retry")}
        onRetry={() => void session.refetch()}
      />
    );
  }
  const unlocked = signedIn && subscribed.data?.active === true;
  const onboards =
    unsubscribed &&
    subscribed.data !== undefined &&
    lists.data !== undefined &&
    onboarded.data !== undefined &&
    opensOnOnboarding(subscribed.data, lists.data, onboarded.data);
  const locked = onboards ? "/welcome" : "/subscribe";
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Protected guard={!signedIn} redirectTo={unlocked ? "/" : locked}>
        <Stack.Screen
          name="sign-in"
          options={{ title: t("signIn.title") }}
          listeners={{ focus: () => analytics.screenViewed({ screen: "sign-in", locale }) }}
        />
      </Stack.Protected>
      <Stack.Protected guard={onboards} redirectTo={signedIn ? "/subscribe" : "/sign-in"}>
        <Stack.Screen
          name="welcome"
          options={{ title: "", headerLargeTitle: false }}
          listeners={{ focus: () => analytics.screenViewed({ screen: "onboarding", locale }) }}
        />
      </Stack.Protected>
      <Stack.Protected
        guard={signedIn && !unlocked && !onboards}
        redirectTo={signedIn ? (onboards ? "/welcome" : "/") : "/sign-in"}
      >
        <Stack.Screen
          name="subscribe"
          options={{ title: "", headerLargeTitle: false }}
          listeners={{ focus: () => analytics.screenViewed({ screen: "paywall", locale }) }}
        />
      </Stack.Protected>
      <Stack.Protected guard={unlocked} redirectTo={signedIn ? locked : "/sign-in"}>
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
      <Stack.Protected guard={signedIn} redirectTo="/sign-in">
        <Stack.Screen
          name="account"
          options={{ title: t("account.title"), presentation: "modal", headerLargeTitle: false }}
          listeners={{ focus: () => analytics.screenViewed({ screen: "account", locale }) }}
        />
      </Stack.Protected>
    </Stack>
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

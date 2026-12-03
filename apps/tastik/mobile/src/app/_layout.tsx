import "../ui/theme.css";
import { TastikClientProvider, useSession } from "@tastik/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import type { ReactNode } from "react";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { IntegrationsProvider, useIntegrations } from "../integrations/provider.tsx";
import { reportUncaughtErrors, startIntegrations } from "../integrations/startup.ts";
import { problemMessage } from "../features/lists/problems.ts";
import { startClient } from "../server.ts";
import {
  AppRoot,
  ErrorState,
  LanguageProvider,
  Loading,
  pickLocale,
  useLanguage,
  useReportOnce,
  useStackOptions,
} from "../ui/index.ts";

const integrations = startIntegrations();
reportUncaughtErrors(integrations.reporting);
const locale = pickLocale(getLocales().map(({ languageTag }) => languageTag));
const client = startClient();
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

function Navigator() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const session = useSession();
  const screenOptions = useStackOptions();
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
  const signedIn = session.data !== null;
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen
          name="sign-in"
          options={{ title: t("signIn.title") }}
          listeners={{ focus: () => analytics.screenViewed({ screen: "sign-in", locale }) }}
        />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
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
          name="lists/[listId]/items/[itemId]"
          options={{ title: t("editItem.title"), presentation: "modal", headerLargeTitle: false }}
          listeners={{ focus: () => analytics.screenViewed({ screen: "edit-item", locale }) }}
        />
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

export default function RootLayout() {
  return (
    <Providers>
      <Navigator />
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

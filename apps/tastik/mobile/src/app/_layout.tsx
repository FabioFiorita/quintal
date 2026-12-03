import "../ui/theme.css";
import { TastikClientProvider, type TastikClient } from "@tastik/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import type { ReactNode } from "react";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { IntegrationsProvider, useIntegrations } from "../integrations/provider.tsx";
import { reportUncaughtErrors, startIntegrations } from "../integrations/startup.ts";
import {
  AppRoot,
  ErrorState,
  LanguageProvider,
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

function startClient(): TastikClient {
  if (__DEV__) {
    const development = require("../development.ts") as typeof import("../development.ts");
    return development.developmentClient();
  }
  throw new Error("The Tastik app has no server client yet.");
}

function Navigator() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  return (
    <Stack screenOptions={useStackOptions()}>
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

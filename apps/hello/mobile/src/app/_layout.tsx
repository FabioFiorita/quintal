import { AnalyticsProvider } from "@hello/analytics";
import { createLocalAnalytics } from "@hello/analytics/local";
import { createHelloClient, HelloClientProvider } from "@hello/client";
import { createHelloI18n, HelloI18nProvider } from "@hello/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import { Stack } from "expo-router";
import { Fragment, use, useState, useSyncExternalStore } from "react";
import type { Scenario } from "../development.ts";

const development = __DEV__
  ? (require("../development.ts") as typeof import("../development.ts"))
  : undefined;
const language = createHelloI18n(getLocales().map(({ languageTag }) => languageTag));
const { analytics } = createLocalAnalytics(development?.reportAnalytics);
const links = development?.developmentLinks ?? {
  getScenario: () => undefined,
  subscribe: () => () => undefined,
};

function realClient() {
  const url = process.env.EXPO_PUBLIC_HELLO_API_ORIGIN;
  if (!url) throw new Error("Set EXPO_PUBLIC_HELLO_API_ORIGIN for the real mobile client.");
  return createHelloClient(url);
}

function createRuntime(scenario: Scenario | undefined) {
  const setup = development?.developmentSetup(scenario);
  return {
    scenario,
    client: setup?.client ?? realClient(),
    i18n: setup?.i18n ?? language,
    queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  };
}

export default function RootLayout() {
  const scenario = useSyncExternalStore(links.subscribe, links.getScenario);
  const [runtime, setRuntime] = useState(() => createRuntime(scenario));
  if (runtime.scenario !== scenario) setRuntime(createRuntime(scenario));
  const { client, i18n, queryClient } = runtime;

  return (
    <HelloI18nProvider i18n={use(i18n)}>
      <HelloClientProvider client={client}>
        <QueryClientProvider client={queryClient}>
          <AnalyticsProvider analytics={analytics}>
            <Stack
              screenOptions={{ headerShown: false }}
              screenLayout={({ children }) => <Fragment key={scenario}>{children}</Fragment>}
            >
              <Stack.Screen
                name="index"
                listeners={{ focus: () => analytics.screenViewed("greetings") }}
              />
            </Stack>
          </AnalyticsProvider>
        </QueryClientProvider>
      </HelloClientProvider>
    </HelloI18nProvider>
  );
}

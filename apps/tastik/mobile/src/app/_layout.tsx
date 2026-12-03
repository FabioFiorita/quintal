import "../ui/theme.css";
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
    </Stack>
  );
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <AppRoot>
      <LanguageProvider locale={locale}>
        <IntegrationsProvider integrations={integrations}>{children}</IntegrationsProvider>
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

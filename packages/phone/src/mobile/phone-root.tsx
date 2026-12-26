import type { AppVersionGate } from "@quintal/api/client";
import { MenuTapGuard } from "@quintal/apple/mobile/menu-tap-guard";
import { useAccountLanguage } from "@quintal/auth/mobile";
import { createLanguage } from "@quintal/i18n/language";
import type { Locale } from "@quintal/i18n/locales";
import { UnexpectedErrorScreen } from "@quintal/integrations/mobile/unexpected-error";
import { AppRoot, ErrorState, Loading } from "@quintal/ui/mobile";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import type { ErrorBoundaryProps } from "expo-router";
import { Suspense, use, type ComponentType, type ReactNode } from "react";
import type { PhoneAccount } from "./entry-gate.tsx";
import type { PhoneEventSchemas } from "./events.ts";
import { IntegrationsProvider } from "./integrations.tsx";
import type { PhoneIntegrations } from "./start-integrations.ts";

interface Session {
  readonly data?: { readonly account: PhoneAccount } | null | undefined;
  readonly error: unknown;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly refetch: () => Promise<unknown>;
}

export interface PhoneScreens<Client, Translate> {
  readonly translator: (locale: Locale) => Translate;
  readonly product: {
    readonly ClientProvider: ComponentType<{ client: Client; children: ReactNode }>;
    readonly useSession: () => Session;
  };
  readonly UpdateRequiredScreen: ComponentType<{ gate: AppVersionGate | undefined }>;
}

interface Started<Client> {
  readonly locale: Locale;
  readonly client: Client;
  readonly queryClient: QueryClient;
  readonly integrations: Pick<
    PhoneIntegrations<PhoneEventSchemas>,
    "reporting" | "errorDetail" | "startingPoints"
  >;
  readonly ready: Promise<unknown>;
  readonly versionGate: AppVersionGate | undefined;
}

export function phoneRoot<Client, Translate>(
  { locale, client, queryClient, integrations, ready, versionGate }: Started<Client>,
  {
    translator,
    product: { ClientProvider, useSession },
    UpdateRequiredScreen,
  }: PhoneScreens<Client, Translate>,
) {
  const { LanguageProvider } = createLanguage(translator);

  function Providers({ children }: { children: ReactNode }) {
    return (
      <AppRoot>
        <LanguageProvider locale={locale}>
          <IntegrationsProvider integrations={integrations}>
            <ClientProvider client={client}>
              <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
            </ClientProvider>
          </IntegrationsProvider>
        </LanguageProvider>
      </AppRoot>
    );
  }

  function Root({ children }: { children: ReactNode }) {
    return (
      <Providers>
        <MenuTapGuard />
        {children}
        <UpdateRequiredScreen gate={versionGate} />
      </Providers>
    );
  }

  function Starting() {
    const { t } = useAccountLanguage();
    return <Loading label={t("app.title")} />;
  }

  function AfterRestore({ children }: SessionGateProps) {
    use(ready);
    const { problemText } = useAccountLanguage();
    const session = useSession();
    if (session.isPending) return <Starting />;
    if (session.isError && session.data === undefined) {
      return (
        <ErrorState title={problemText(session.error)} onRetry={() => void session.refetch()} />
      );
    }
    return children(session.data?.account);
  }

  function SessionGate({ children }: SessionGateProps) {
    const { startingPoints } = integrations;
    const session = (
      <Suspense fallback={<Starting />}>
        <AfterRestore>{children}</AfterRestore>
      </Suspense>
    );
    return startingPoints ? <startingPoints.Gate>{session}</startingPoints.Gate> : session;
  }

  function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
    const { reporting, errorDetail } = integrations;
    return (
      <Providers>
        <UnexpectedErrorScreen
          error={error}
          retry={retry}
          reporting={reporting}
          errorDetail={errorDetail}
        />
      </Providers>
    );
  }

  return { Root, SessionGate, ErrorBoundary };
}

interface SessionGateProps {
  children: (account: PhoneAccount | undefined) => ReactNode;
}

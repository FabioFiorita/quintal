import type { AppVersionGate } from "@quintal/api/client";
import { MenuTapGuard } from "@quintal/apple/mobile/menu-tap-guard";
import { useAccountLanguage } from "@quintal/auth/mobile";
import { createLanguage } from "@quintal/i18n/language";
import type { Locale } from "@quintal/i18n/locales";
import { AppRoot, ErrorState, Loading, UnexpectedErrorScreen } from "@quintal/ui/mobile";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import type { ErrorBoundaryProps } from "expo-router";
import { Suspense, use, type ComponentType, type ReactNode } from "react";
import type { AppEventSchemas } from "./app-events.ts";
import { IntegrationsProvider, type AppIntegrations } from "./app-integrations.tsx";

export interface PhoneAccount {
  readonly id: string;
  readonly emailVerified: boolean;
}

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
  readonly useChosenLocale?: ((ofPhone: Locale) => Locale) | undefined;
}

interface Started<Client> {
  readonly locale: Locale;
  readonly client: Client;
  readonly queryClient: QueryClient;
  readonly integrations: Pick<
    AppIntegrations<AppEventSchemas>,
    "reporting" | "errorDetail" | "startingPoints"
  >;
  readonly ready: Promise<unknown>;
  readonly versionGate: AppVersionGate;
}

export function phoneRoot<Client, Translate>(
  { locale, client, queryClient, integrations, ready, versionGate }: Started<Client>,
  {
    translator,
    product: { ClientProvider, useSession },
    UpdateRequiredScreen,
    useChosenLocale,
  }: PhoneScreens<Client, Translate>,
) {
  const { LanguageProvider } = createLanguage(translator);

  const ChosenLanguage = ({ children }: { children: ReactNode }) => (
    <LanguageProvider locale={useChosenLocale?.(locale) ?? locale}>{children}</LanguageProvider>
  );

  function Providers({ children }: { children: ReactNode }) {
    return (
      <AppRoot>
        <ChosenLanguage>
          <IntegrationsProvider integrations={integrations}>
            <ClientProvider client={client}>
              <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
            </ClientProvider>
          </IntegrationsProvider>
        </ChosenLanguage>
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

import {
  createPorcelainClient,
  createPorcelainQueryClient,
  PorcelainClientProvider,
  porcelain,
  porcelainOnboarding,
} from "@porcelain/client";
import { phoneOrigins, type PushData } from "@porcelain/contracts";
import { memorySessionStore } from "@quintal/auth/client";
import { createLocalNativeSignIn } from "@quintal/auth/native-sign-in/local";
import { createLocalAnalytics } from "@quintal/integrations/analytics/local";
import { createLocalHaptics } from "@quintal/integrations/haptics/local";
import { localNotifications } from "@quintal/integrations/notifications/local";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { AppEntryGate, IntegrationsProvider } from "@quintal/phone/app";
import { QueryClientProvider } from "@tanstack/react-query";
import { fetch } from "expo/fetch";
import type { ReactNode } from "react";
import { openWorld } from "../sample-world.ts";
import { eventSchemas } from "../integrations/analytics/events.ts";
import { onboarding, useChosenLocale } from "../kept.ts";
import { LanguageProvider } from "../ui/index.ts";

type World = Awaited<ReturnType<typeof openWorld>>;

const address = location.origin;
export const session = memorySessionStore();
export const client = createPorcelainClient(address, {
  session,
  appOrigin: phoneOrigins[0],
  fetch: (...asked) => fetch(...asked),
});
const queries = createPorcelainQueryClient(client);
const { analytics } = createLocalAnalytics(eventSchemas);
const { haptics } = createLocalHaptics();
const { nativeSignIn } = createLocalNativeSignIn();
export const phone = localNotifications<PushData>();
const integrations = {
  nativeSignIn,
  analytics,
  haptics,
  onboarding,
  notifications: phone.notifications,
};

function ChosenLanguage({ children }: { children: ReactNode }) {
  return <LanguageProvider locale={useChosenLocale("en")}>{children}</LanguageProvider>;
}

function DecidedEntry({ children }: { children: ReactNode }) {
  const session = porcelain.useSession();
  return session.isPending ? null : (
    <AppEntryGate account={session.data?.account} flow={porcelainOnboarding}>
      {() => children}
    </AppEntryGate>
  );
}

export function useTestScreen() {
  const { render } = useScreenRoot();

  const draw = (shown: ReactNode) =>
    render(
      <ChosenLanguage>
        <IntegrationsProvider integrations={integrations}>
          <PorcelainClientProvider client={client}>
            <QueryClientProvider client={queries}>
              <DecidedEntry>{shown}</DecidedEntry>
            </QueryClientProvider>
          </PorcelainClientProvider>
        </IntegrationsProvider>
      </ChosenLanguage>,
    );

  function open(screen: ReactNode) {
    const place: unknown = routerNavigations().at(-1);
    setRouterHistory({ params: (place as { params: Record<string, string> }).params });
    draw(screen);
  }

  async function show(
    screen: ReactNode,
    paramsIn: (world: World) => Record<string, string> = () => ({}),
  ) {
    queries.clear();
    const world = await openWorld({
      address,
      client,
      refresh: () => queries.invalidateQueries(),
    });
    setRouterHistory({ params: paramsIn(world) });
    draw(screen);
    return world;
  }

  return { draw, open, show };
}

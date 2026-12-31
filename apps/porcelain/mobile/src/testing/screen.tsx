import {
  createPorcelainClient,
  createPorcelainQueryClient,
  PorcelainClientProvider,
} from "@porcelain/client";
import { phoneOrigins } from "@porcelain/contracts";
import { memorySessionStore } from "@quintal/auth/client";
import { createLocalAnalytics } from "@quintal/integrations/analytics/local";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { IntegrationsProvider } from "@quintal/phone/app";
import { QueryClientProvider } from "@tanstack/react-query";
import { fetch } from "expo/fetch";
import type { ReactNode } from "react";
import { openWorld } from "../features/start/world.ts";
import { eventSchemas } from "../integrations/analytics/events.ts";
import { useChosenLocale } from "../kept.ts";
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
const integrations = createLocalAnalytics(eventSchemas);

function ChosenLanguage({ children }: { children: ReactNode }) {
  return <LanguageProvider locale={useChosenLocale("en")}>{children}</LanguageProvider>;
}

export function useTestScreen() {
  const { render } = useScreenRoot();

  const draw = (shown: ReactNode) =>
    render(
      <ChosenLanguage>
        <IntegrationsProvider integrations={integrations}>
          <PorcelainClientProvider client={client}>
            <QueryClientProvider client={queries}>{shown}</QueryClientProvider>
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
    const world = await openWorld({ address, client, queries });
    setRouterHistory({ params: paramsIn(world) });
    draw(screen);
    return world;
  }

  return { draw, open, show };
}

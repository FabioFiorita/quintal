import { PorcelainClientProvider } from "@porcelain/client";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { openWorld } from "../features/start/world.ts";
import { LanguageProvider, useChosenLocale } from "../language.ts";
import { porcelain, queries } from "../porcelain.ts";

type World = Awaited<ReturnType<typeof openWorld>>;

function ChosenLanguage({ children }: { children: ReactNode }) {
  return <LanguageProvider locale={useChosenLocale()}>{children}</LanguageProvider>;
}

export function useTestScreen() {
  const { render } = useScreenRoot();

  const draw = (shown: ReactNode) =>
    render(
      <ChosenLanguage>
        <PorcelainClientProvider value={porcelain}>
          <QueryClientProvider client={queries}>{shown}</QueryClientProvider>
        </PorcelainClientProvider>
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
    const world = await openWorld();
    setRouterHistory({ params: paramsIn(world) });
    draw(screen);
    return world;
  }

  return { draw, open, show };
}

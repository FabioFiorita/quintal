import { TastikClientProvider, type TastikClient } from "@tastik/client";
import type { Locale } from "@tastik/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider, type RouterHistory } from "@tanstack/react-router";
import { IntegrationsProvider } from "./integrations/index.tsx";
import type { Integrations } from "./integrations/startup.ts";
import { LanguageProvider } from "./language.tsx";
import { routeTree } from "./routeTree.gen.ts";
import type { Screen } from "./screens.ts";
import "./styles.css";

declare module "@tanstack/react-router" {
  interface Register {
    router: TastikRouter["router"];
  }
  interface StaticDataRouteOption {
    screen?: Screen;
  }
}

export type TastikRouter = ReturnType<typeof createTastikRouter>;

export function createTastikRouter(
  { analytics, reporting }: Integrations,
  locale: Locale,
  history?: RouterHistory,
) {
  const router = createRouter({
    routeTree,
    history,
    basepath: import.meta.env.BASE_URL,
    defaultOnCatch: (error) => reporting.report(error, { where: "screen", screen: screen() }),
  });
  function screen(): Screen | "unknown" {
    const leaf = router.state.matches.at(-1);
    if (!leaf) return "unknown";
    if (leaf.status === "notFound" || leaf.routeId === "__root__") return "not_found";
    return leaf.staticData.screen ?? "unknown";
  }
  router.subscribe("onResolved", ({ fromLocation, pathChanged }) => {
    const current = screen();
    if (current !== "unknown" && (!fromLocation || pathChanged)) {
      analytics.screenViewed({ screen: current, locale });
    }
  });
  return { router, screen };
}

export function createTastikQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

export function TastikWeb({
  client,
  integrations,
  locale,
  queryClient,
  router,
}: {
  client: TastikClient;
  integrations: Integrations;
  locale: Locale;
  queryClient: QueryClient;
  router: TastikRouter;
}) {
  return (
    <LanguageProvider locale={locale}>
      <IntegrationsProvider integrations={integrations}>
        <TastikClientProvider client={client}>
          <QueryClientProvider client={queryClient}>
            <RouterProvider router={router.router} />
          </QueryClientProvider>
        </TastikClientProvider>
      </IntegrationsProvider>
    </LanguageProvider>
  );
}

import { HelloClientProvider, type HelloClient } from "@hello/client";
import { HelloI18nProvider, type HelloI18n } from "@hello/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider, type RouterHistory } from "@tanstack/react-router";
import type { Analytics } from "./integrations/analytics/events.ts";
import { AnalyticsProvider } from "./integrations/analytics/index.tsx";
import { PlatformProvider, type Platform } from "./integrations/platform/index.tsx";
import { routeTree } from "./routeTree.gen.ts";
import "./styles.css";

export function createHelloRouter(analytics: Analytics, history?: RouterHistory) {
  const router = createRouter({
    routeTree,
    history,
    defaultOnCatch: () => analytics.errorCaught({ boundary: "app_root" }),
  });
  router.subscribe("onResolved", ({ fromLocation, toLocation, pathChanged }) => {
    if (toLocation.pathname === "/" && (!fromLocation || pathChanged)) {
      analytics.screenViewed("greetings");
    }
  });
  return router;
}

export function createHelloQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

export function HelloWeb({
  analytics,
  client,
  i18n,
  platform,
  queryClient,
  router,
}: {
  analytics: Analytics;
  client: HelloClient;
  i18n: HelloI18n;
  platform: Platform;
  queryClient: QueryClient;
  router: ReturnType<typeof createHelloRouter>;
}) {
  return (
    <HelloI18nProvider i18n={i18n}>
      <HelloClientProvider client={client}>
        <QueryClientProvider client={queryClient}>
          <PlatformProvider platform={platform}>
            <AnalyticsProvider analytics={analytics}>
              <RouterProvider router={router} />
            </AnalyticsProvider>
          </PlatformProvider>
        </QueryClientProvider>
      </HelloClientProvider>
    </HelloI18nProvider>
  );
}

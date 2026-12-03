import {
  sessionQueryOptions,
  TastikApiError,
  TastikClientProvider,
  type TastikClient,
} from "@tastik/client";
import type { Locale } from "@tastik/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider, type RouterHistory } from "@tanstack/react-router";
import { IntegrationsProvider } from "./integrations/index.tsx";
import type { Integrations } from "./integrations/startup.ts";
import { LanguageProvider } from "./language.tsx";
import { routeTree } from "./routeTree.gen.ts";
import { isSignedOutScreen, type Screen } from "./screens.ts";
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

export interface TastikServices {
  client: TastikClient;
  queryClient: QueryClient;
}

export interface TastikRouterContext extends TastikServices {
  isLaunching: () => boolean;
}

function errorCode(error: unknown) {
  return error instanceof TastikApiError ? error.body.error : undefined;
}

export function createTastikRouter(
  { analytics, reporting }: Integrations,
  locale: Locale,
  context: TastikServices,
  history?: RouterHistory,
) {
  let launching = true;
  const router = createRouter({
    routeTree,
    history,
    context: { ...context, isLaunching: () => launching } satisfies TastikRouterContext,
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
    launching = false;
    const current = screen();
    if (current !== "unknown" && (!fromLocation || pathChanged)) {
      analytics.screenViewed({ screen: current, locale });
    }
  });
  function redirectFor(error: unknown) {
    const code = errorCode(error);
    if (code === "not_signed_in") {
      context.queryClient.setQueryData(sessionQueryOptions(context.client).queryKey, null);
      if (isSignedOutScreen(screen())) return;
      void router.navigate({
        to: "/sign-in",
        search: { next: router.state.location.href, ended: true },
      });
    }
    if (
      code === "subscription_required" &&
      screen() !== "paywall" &&
      !isSignedOutScreen(screen())
    ) {
      void router.navigate({ to: "/subscribe", search: { next: router.state.location.href } });
    }
  }
  context.queryClient.getQueryCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error") redirectFor(event.action.error);
  });
  context.queryClient.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error") redirectFor(event.action.error);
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

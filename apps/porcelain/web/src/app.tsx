import {
  porcelain,
  PorcelainClientProvider,
  readTopicAhead,
  RecordReviewWork,
  type FirstRunOnDevice,
  type PorcelainClient,
} from "@porcelain/client";
import { downloadUrl } from "@porcelain/i18n/site";
import type { AppUpdateStore, DesktopShell } from "@quintal/desktop/web";
import { followRouter, routerDefaults, type WayToProviders } from "@quintal/web";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { UpdateRequiredScreen } from "./features/account/account.tsx";
import { keptView } from "./features/changes/use-review.ts";
import { keptPlace } from "./features/topic/kept-place.ts";
import type { Integrations } from "./integrations/startup.ts";
import { chosenLocale, LanguageProvider, useLanguageChoice } from "./language.tsx";
import { screens, type Screen } from "./screens.ts";
import { useDocumentLanguage } from "./ui/hooks/use-document-language.ts";
import { routeTree } from "./routeTree.gen.ts";
import "./theme.css";

interface PorcelainServices extends FirstRunOnDevice, WayToProviders {
  client: PorcelainClient;
  queries: QueryClient;
  appUpdates?: AppUpdateStore | undefined;
}

export interface PorcelainRouterContext extends PorcelainServices {
  analytics: Integrations["analytics"];
  readAhead: (topicId: string) => void;
}

type PorcelainRouter = ReturnType<typeof createPorcelainRouter>["router"];

declare module "@tanstack/react-router" {
  interface Register {
    router: PorcelainRouter;
  }
  interface StaticDataRouteOption {
    screen?: Screen;
  }
}

export function createPorcelainRouter(
  { analytics, reporting }: Integrations,
  services: PorcelainServices,
) {
  const { client, queries } = services;
  const sessionKey = porcelain.sessionQueryOptions(client).queryKey;
  const readAhead = (topicId: string) =>
    void readTopicAhead(queries, client, topicId, {
      ...keptView(),
      open: keptPlace(topicId).search.path,
    });
  const context: PorcelainRouterContext = { ...services, analytics, readAhead };
  const router = createRouter({
    ...routerDefaults,
    routeTree,
    context,
    basepath: import.meta.env.BASE_URL,
  });
  const followed = followRouter({
    router,
    screens,
    locale: chosenLocale,
    analytics,
    reporting,
    queryClient: queries,
    sessionKey,
  });
  services.forgetOnSignOut(queries, sessionKey);
  return { router, ...followed };
}

export function PorcelainWeb({
  client,
  queries,
  integrations,
  router,
  updateRequired,
}: {
  client: PorcelainClient;
  queries: QueryClient;
  integrations: Integrations;
  router: PorcelainRouter;
  updateRequired?: DesktopShell["updateRequired"] | undefined;
}) {
  const { locale } = useLanguageChoice();
  useDocumentLanguage(locale);
  return (
    <LanguageProvider locale={locale}>
      <PorcelainClientProvider client={client}>
        <QueryClientProvider client={queries}>
          <RecordReviewWork analytics={integrations.analytics} />
          <RouterProvider router={router} />
          {updateRequired ? (
            <UpdateRequiredScreen {...updateRequired} downloadUrl={downloadUrl} />
          ) : null}
        </QueryClientProvider>
      </PorcelainClientProvider>
    </LanguageProvider>
  );
}

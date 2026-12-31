import {
  porcelain,
  PorcelainClientProvider,
  readTopicAhead,
  RecordReviewWork,
  type PorcelainClient,
} from "@porcelain/client";
import { followRouter, routerDefaults } from "@quintal/web";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { keptView } from "./features/changes/use-review.ts";
import { keptPlace } from "./features/topic/kept-place.ts";
import type { Integrations } from "./integrations/startup.ts";
import { chosenLocale, LanguageProvider, useLanguageChoice } from "./language.tsx";
import { screens, type Screen } from "./screens.ts";
import { useDocumentLanguage } from "./ui/hooks/use-document-language.ts";
import { routeTree } from "./routeTree.gen.ts";
import "./theme.css";

export interface PorcelainRouterContext {
  client: PorcelainClient;
  queries: QueryClient;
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
  { client, queries }: Pick<PorcelainRouterContext, "client" | "queries">,
) {
  const readAhead = (topicId: string) =>
    void readTopicAhead(queries, client, topicId, {
      ...keptView(),
      open: keptPlace(topicId).search.path,
    });
  const context: PorcelainRouterContext = { client, queries, readAhead };
  const router = createRouter({ ...routerDefaults, routeTree, context });
  const followed = followRouter({
    router,
    screens,
    locale: chosenLocale,
    analytics,
    reporting,
    queryClient: queries,
    sessionKey: porcelain.sessionQueryOptions(client).queryKey,
  });
  return { router, ...followed };
}

export function PorcelainWeb({
  client,
  queries,
  integrations,
  router,
}: {
  client: PorcelainClient;
  queries: QueryClient;
  integrations: Integrations;
  router: PorcelainRouter;
}) {
  const { locale } = useLanguageChoice();
  useDocumentLanguage(locale);
  return (
    <LanguageProvider locale={locale}>
      <PorcelainClientProvider client={client}>
        <QueryClientProvider client={queries}>
          <RecordReviewWork analytics={integrations.analytics} />
          <RouterProvider router={router} />
        </QueryClientProvider>
      </PorcelainClientProvider>
    </LanguageProvider>
  );
}

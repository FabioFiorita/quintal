import { PorcelainClientProvider, readTopicAhead, type PorcelainClient } from "@porcelain/client";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import {
  createRouter,
  parseSearchWith,
  RouterProvider,
  stringifySearchWith,
} from "@tanstack/react-router";
import { keptView } from "./features/changes/use-review.ts";
import { keptPlace } from "./features/topic/kept-place.ts";
import { LanguageProvider, useLanguageChoice } from "./language.tsx";
import { useDocumentLanguage } from "./ui/hooks/use-document-language.ts";
import { routeTree } from "./routeTree.gen.ts";
import "./theme.css";

const asWritten = (value: string) => value;

const router = createRouter({
  routeTree,
  context: { linkRefused: false, cameThroughDoor: false, readAhead: () => undefined },
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  parseSearch: parseSearchWith(asWritten),
  stringifySearch: stringifySearchWith(String),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

export function PorcelainWeb({
  client,
  queries,
  linkRefused,
  cameThroughDoor,
}: {
  client: PorcelainClient;
  queries: QueryClient;
  linkRefused: boolean;
  cameThroughDoor: boolean;
}) {
  const { locale } = useLanguageChoice();
  const readAhead = (topicId: string) =>
    void readTopicAhead(queries, client, topicId, {
      ...keptView(),
      open: keptPlace(topicId).search.path,
    });
  useDocumentLanguage(locale);
  return (
    <LanguageProvider locale={locale}>
      <PorcelainClientProvider value={client}>
        <QueryClientProvider client={queries}>
          <RouterProvider router={router} context={{ linkRefused, cameThroughDoor, readAhead }} />
        </QueryClientProvider>
      </PorcelainClientProvider>
    </LanguageProvider>
  );
}

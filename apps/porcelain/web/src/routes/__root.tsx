import type { PorcelainClient } from "@porcelain/client";
import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext } from "@tanstack/react-router";
import { ErrorPage, NotFoundPage } from "@/features/problem-pages.tsx";

export const Route = createRootRouteWithContext<{
  client: PorcelainClient;
  queries: QueryClient;
  readAhead: (topicId: string) => void;
}>()({
  errorComponent: ErrorPage,
  notFoundComponent: NotFoundPage,
});

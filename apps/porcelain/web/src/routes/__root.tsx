import { createRootRouteWithContext } from "@tanstack/react-router";
import type { PorcelainRouterContext } from "@/app.tsx";
import { ErrorPage, NotFoundPage } from "@/features/problem-pages.tsx";

export const Route = createRootRouteWithContext<PorcelainRouterContext>()({
  errorComponent: ErrorPage,
  notFoundComponent: NotFoundPage,
});

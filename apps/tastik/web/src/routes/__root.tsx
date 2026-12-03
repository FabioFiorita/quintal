import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import type { TastikRouterContext } from "../app.tsx";
import { AppError } from "../app-error.tsx";
import { NotFound } from "../not-found.tsx";

export const Route = createRootRouteWithContext<TastikRouterContext>()({
  component: Outlet,
  errorComponent: AppError,
  notFoundComponent: NotFound,
});

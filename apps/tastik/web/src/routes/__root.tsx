import { createRootRoute, Outlet } from "@tanstack/react-router";
import { AppError } from "../app-error.tsx";
import { NotFound } from "../not-found.tsx";

export const Route = createRootRoute({
  component: Outlet,
  errorComponent: AppError,
  notFoundComponent: NotFound,
});

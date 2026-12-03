import { createRootRoute } from "@tanstack/react-router";
import { AppError } from "../app-error.tsx";
import { AppShell } from "../app-shell.tsx";
import { NotFound } from "../not-found.tsx";

export const Route = createRootRoute({
  component: AppShell,
  errorComponent: AppError,
  notFoundComponent: NotFound,
});

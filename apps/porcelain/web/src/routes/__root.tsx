import { useMediaQuery } from "@quintal/ui/web";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import { sidebarFits } from "@/features/sidebar/sidebar-button.tsx";
import { Sidebar } from "@/features/sidebar/sidebar.tsx";
import { ErrorPage, NotFoundPage } from "@/features/problem-pages.tsx";

export const Route = createRootRoute({
  component: Shell,
  errorComponent: ErrorPage,
  notFoundComponent: NotFoundPage,
});

function Shell() {
  const fits = useMediaQuery(sidebarFits);
  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {fits ? (
        <div className="w-62 shrink-0">
          <Sidebar />
        </div>
      ) : null}
      <div className="h-full flex-1">
        <Outlet />
      </div>
    </div>
  );
}

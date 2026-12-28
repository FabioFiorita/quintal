import { useLiveUpdates } from "@porcelain/client";
import { useMediaQuery } from "@quintal/ui/web";
import { useQueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet, useLocation, useParams } from "@tanstack/react-router";
import { desktop } from "@/desktop.ts";
import { Gate } from "@/features/pairing/gate.tsx";
import { PairScreen } from "@/features/pairing/pair-screen.tsx";
import { ErrorPage, NotFoundPage } from "@/features/problem-pages.tsx";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { SampleRoom } from "@/features/sample/sample-room.tsx";
import { AwaySettings } from "@/features/settings/settings-page.tsx";
import { sidebarFits } from "@/features/sidebar/sidebar-button.tsx";
import { Sidebar } from "@/features/sidebar/sidebar.tsx";

export const Route = createRootRouteWithContext<{ linkRefused: boolean }>()({
  component: Root,
  errorComponent: ErrorPage,
  notFoundComponent: NotFoundPage,
});

function Root() {
  const { linkRefused } = Route.useRouteContext();
  const { topicId } = useParams({ strict: false });
  const { pathname } = useLocation();
  if (topicId === sampleTopicId) {
    return (
      <SampleRoom>
        <Outlet />
      </SampleRoom>
    );
  }
  if (pathname === "/welcome") return <Outlet />;
  const away = desktop && pathname === "/settings" ? <AwaySettings desktop={desktop} /> : undefined;
  return (
    <Gate stranger={away ?? <PairScreen linkRefused={linkRefused} />} unreachable={away}>
      <Shell />
    </Gate>
  );
}

function Shell() {
  useLiveUpdates(useQueryClient());
  const fits = useMediaQuery(sidebarFits);
  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {fits ? (
        <div className="w-62 shrink-0">
          <Sidebar />
        </div>
      ) : null}
      <div className="h-full flex-1 wide:pl-2 desk:pl-0">
        <Outlet />
      </div>
    </div>
  );
}

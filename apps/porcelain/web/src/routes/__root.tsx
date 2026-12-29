import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@quintal/ui/shadcn/resizable";
import { SidebarProvider } from "@quintal/ui/shadcn/sidebar";
import { createRootRouteWithContext, Outlet, useLocation } from "@tanstack/react-router";
import { door } from "@/connection.ts";
import { desktop } from "@/desktop.ts";
import { useConnection } from "@/features/connection.ts";
import { AtTheDoor, DoorUnreachable } from "@/features/pairing/door-pages.tsx";
import { Gate } from "@/features/pairing/gate.tsx";
import { PairScreen } from "@/features/pairing/pair-screen.tsx";
import { ErrorPage, NotFoundPage } from "@/features/problem-pages.tsx";
import { AwaySettings } from "@/features/settings/settings-page.tsx";
import { useDock, useSidebarFits } from "@/features/sidebar/dock.ts";
import { Jump } from "@/features/sidebar/jump.tsx";
import { Rail } from "@/features/sidebar/rail.tsx";
import { ReviewList } from "@/features/sidebar/review-list.tsx";
import { useLanguage } from "@/language.tsx";

export const Route = createRootRouteWithContext<{
  linkRefused: boolean;
  cameThroughDoor: boolean;
  readAhead: (topicId: string) => void;
}>()({
  component: Root,
  errorComponent: ErrorPage,
  notFoundComponent: NotFoundPage,
});

function Root() {
  const { linkRefused, cameThroughDoor } = Route.useRouteContext();
  const { pathname } = useLocation();
  const away = desktop && pathname === "/settings" ? <AwaySettings desktop={desktop} /> : undefined;
  if (door) {
    return (
      <Gate
        stranger={<AtTheDoor door={door} refused={cameThroughDoor} />}
        unreachable={<DoorUnreachable door={door} />}
      >
        <Shell />
      </Gate>
    );
  }
  return (
    <Gate stranger={away ?? <PairScreen linkRefused={linkRefused} />} unreachable={away}>
      <Shell />
    </Gate>
  );
}

function Shell() {
  useConnection();
  const { t } = useLanguage();
  const fits = useSidebarFits();
  const { isOpen, toggle } = useDock();
  const docked = fits && isOpen;
  return (
    <SidebarProvider
      open={docked}
      onOpenChange={() => (fits ? toggle() : undefined)}
      className={`h-dvh min-h-0 overflow-hidden text-sm ${fits ? "[--after-lights:36px] [--rail:48px]" : "[--after-lights:84px]"} ${docked ? "" : "undocked"}`}
    >
      <Jump>
        {fits ? <Rail /> : null}
        <ResizablePanelGroup autoSaveId="porcelain.sidebar" className="min-w-0 flex-1">
          {docked ? (
            <>
              <ResizablePanel id="reviews" defaultSize="308px" minSize="230px" maxSize="460px">
                <ReviewList />
              </ResizablePanel>
              <ResizableHandle aria-label={t("sidebar.resize")} />
            </>
          ) : null}
          <ResizablePanel id="review" className="bg-paper">
            <Outlet />
          </ResizablePanel>
        </ResizablePanelGroup>
      </Jump>
    </SidebarProvider>
  );
}

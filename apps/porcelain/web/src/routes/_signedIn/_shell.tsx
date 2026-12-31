import { useLiveUpdates } from "@porcelain/client";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@quintal/ui/shadcn/resizable";
import { SidebarProvider } from "@quintal/ui/shadcn/sidebar";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AccountWindow } from "@/features/account/account-window.tsx";
import { useDock, useSidebarFits } from "@/features/sidebar/dock.ts";
import { Jump } from "@/features/sidebar/jump.tsx";
import { Rail } from "@/features/sidebar/rail.tsx";
import { ReviewList } from "@/features/sidebar/review-list.tsx";
import { useLanguage } from "@/language.tsx";

export const Route = createFileRoute("/_signedIn/_shell")({ component: Shell });

function Shell() {
  useLiveUpdates();
  const { t } = useLanguage();
  const fits = useSidebarFits();
  const { isOpen, toggle } = useDock();
  const docked = fits && isOpen;
  return (
    <SidebarProvider
      open={docked}
      onOpenChange={() => (fits ? toggle() : undefined)}
      className={`h-dvh min-h-0 overflow-hidden text-sm ${docked ? "" : "undocked"}`}
    >
      <AccountWindow>
        <Jump>
          {docked ? <Rail /> : null}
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
      </AccountWindow>
    </SidebarProvider>
  );
}

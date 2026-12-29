import { createRootRouteWithContext, Outlet, useLocation, useParams } from "@tanstack/react-router";
import { door } from "@/connection.ts";
import { desktop } from "@/desktop.ts";
import { useConnection } from "@/features/connection.ts";
import { AtTheDoor, DoorUnreachable } from "@/features/pairing/door-pages.tsx";
import { Gate } from "@/features/pairing/gate.tsx";
import { PairScreen } from "@/features/pairing/pair-screen.tsx";
import { ErrorPage, NotFoundPage } from "@/features/problem-pages.tsx";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { SampleRoom } from "@/features/sample/sample-room.tsx";
import { AwaySettings } from "@/features/settings/settings-page.tsx";
import { useDock, useSidebarFits } from "@/features/sidebar/dock.ts";
import { Jump } from "@/features/sidebar/jump.tsx";
import { Sidebar } from "@/features/sidebar/sidebar.tsx";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { useShortcut, useShortcutHint } from "@/ui/hooks/use-shortcut.ts";
import { PanelLeftIcon } from "@/ui/icons.ts";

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
  const { topicId } = useParams({ strict: false });
  const { pathname } = useLocation();
  if (topicId === sampleTopicId) {
    return (
      <SampleRoom>
        <Outlet />
      </SampleRoom>
    );
  }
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
  const fits = useSidebarFits();
  const { isOpen, toggle } = useDock();
  const docked = fits && isOpen;
  useShortcut(fits ? "mod+b" : null, toggle);
  return (
    <Jump>
      <div className={`flex h-dvh overflow-hidden bg-background ${docked ? "" : "undocked"}`}>
        {fits ? (
          <div
            inert={!isOpen}
            className={`shrink-0 overflow-hidden transition-[width] duration-200 ease-settle ${isOpen ? "w-68" : "w-0"}`}
          >
            <div className="h-full w-68">
              <Sidebar action={<HideSidebar onHide={toggle} />} />
            </div>
          </div>
        ) : null}
        <div className="h-full flex-1 undocked:wide:pl-2">
          <Outlet />
        </div>
      </div>
    </Jump>
  );
}

function HideSidebar({ onHide }: { onHide: () => void }) {
  const { t } = useLanguage();
  const { text, ariaKeyshortcuts } = useShortcutHint("mod+b");
  const label = t("sidebar.hide");
  return (
    <IconButton
      label={label}
      tooltip={`${label} (${text})`}
      aria-keyshortcuts={ariaKeyshortcuts}
      onClick={onHide}
    >
      <PanelLeftIcon />
    </IconButton>
  );
}

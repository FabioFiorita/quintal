import { inbox, useProjects, useTopics } from "@porcelain/client";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@quintal/ui/shadcn/sidebar";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ThemeMenu } from "@/features/theme-menu.tsx";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { InboxIcon, SettingsIcon } from "@/ui/icons.ts";
import { Logo } from "@/ui/logo.tsx";
import { useDock, useSidebarFits } from "./dock.ts";
import { useChosenProject } from "./listed.ts";

export function Rail({ onLeave }: { onLeave?: (() => void) | undefined }) {
  const { t } = useLanguage();
  const projects = useProjects().data ?? [];
  const { needsYou } = inbox(useTopics().data ?? []);
  const { chosen, choose } = useChosenProject();
  const fits = useSidebarFits();
  const { isOpen, toggle } = useDock();
  const pick = (id?: string) => {
    choose(id);
    if (fits && !isOpen) toggle();
  };
  return (
    <Sidebar collapsible="none" className="w-(--rail) shrink-0">
      <div
        data-titlebar=""
        className="grid h-13 shrink-0 place-items-center border-r titlebar-inset:border-transparent"
      >
        <Logo className="size-7 titlebar-inset:hidden" />
      </div>
      <SidebarContent className="border-r px-1.5 py-1">
        <nav aria-label={t("sidebar.projects")}>
          <SidebarMenu>
            <RailItem
              label={t("sidebar.title")}
              active={!chosen}
              waits={needsYou.length > 0}
              onPick={() => pick()}
            >
              <InboxIcon />
            </RailItem>
            {projects.length > 1
              ? projects.map(({ id, name }) => (
                  <RailItem
                    key={id}
                    label={name}
                    active={chosen?.id === id}
                    waits={needsYou.some(({ projectId }) => projectId === id)}
                    onPick={() => pick(id)}
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-5 shrink-0 place-items-center rounded-md bg-foreground/10 text-xs font-semibold uppercase"
                    >
                      {name.charAt(0)}
                    </span>
                  </RailItem>
                ))
              : null}
          </SidebarMenu>
        </nav>
      </SidebarContent>
      <SidebarFooter className="items-center border-r px-1.5">
        <ThemeMenu />
        <IconButton label={t("view.settings")} render={<Link to="/settings" />} onClick={onLeave}>
          <SettingsIcon />
        </IconButton>
      </SidebarFooter>
    </Sidebar>
  );
}

function RailItem({
  label,
  active,
  waits,
  onPick,
  children,
}: {
  label: string;
  active: boolean;
  waits: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        aria-pressed={active}
        isActive={active}
        tooltip={{ children: label, hidden: false }}
        onClick={onPick}
        className="size-9 justify-center p-0"
      >
        {children}
        <span className="sr-only">{waits ? `${label}, ${t("sidebar.needsYou")}` : label}</span>
      </SidebarMenuButton>
      {waits ? (
        <SidebarMenuBadge
          aria-hidden="true"
          className="top-1 right-1 size-1.5 min-w-0 rounded-full bg-amber p-0"
        />
      ) : null}
    </SidebarMenuItem>
  );
}

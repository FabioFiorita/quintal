import { needsYou, useProjects, useTopics } from "@porcelain/client";
import {
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@quintal/ui/shadcn/sidebar";
import type { ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { InboxIcon } from "@/ui/icons.ts";
import { Logo } from "@/ui/logo.tsx";
import { useChosenProject, useHasRail } from "./listed.ts";

export function Rail() {
  const { t } = useLanguage();
  const projects = useProjects().data ?? [];
  const waiting = (useTopics().data ?? []).filter(needsYou);
  const { chosen, choose } = useChosenProject();
  if (!useHasRail()) return null;
  return (
    <Sidebar collapsible="none" className="w-12 shrink-0">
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
              waits={waiting.length > 0}
              onPick={() => choose(undefined)}
            >
              <InboxIcon />
            </RailItem>
            {projects.map(({ id, name }) => (
              <RailItem
                key={id}
                label={name}
                active={chosen?.id === id}
                waits={waiting.some(({ projectId }) => projectId === id)}
                onPick={() => choose(id)}
              >
                <span
                  aria-hidden="true"
                  className="grid size-5 shrink-0 place-items-center rounded-md bg-foreground/10 text-xs font-semibold uppercase"
                >
                  {name.charAt(0)}
                </span>
              </RailItem>
            ))}
          </SidebarMenu>
        </nav>
      </SidebarContent>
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

import { needsYou, useProjects, useTopics } from "@porcelain/client";
import {
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@quintal/ui/shadcn/sidebar";
import type { Project } from "@porcelain/contracts";
import { useState, type ReactNode } from "react";
import { useOpenAccount } from "@/features/account/account-window.tsx";
import { RemoveProjectDialog } from "@/features/settings/remove-project.tsx";
import { useLanguage } from "@/language.tsx";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/ui/context-menu.tsx";
import { InboxIcon, PreferencesIcon, TrashIcon } from "@/ui/icons.ts";
import { Logo } from "@/ui/logo.tsx";
import { useChosenProject, useHasRail } from "./listed.ts";

export function Rail({ onLeave }: { onLeave?: (() => void) | undefined }) {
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
            <SidebarMenuItem>
              <RailItem
                label={t("sidebar.title")}
                active={!chosen}
                waits={waiting.length > 0}
                onPick={() => choose(undefined)}
              >
                <InboxIcon />
              </RailItem>
            </SidebarMenuItem>
            {projects.map((project) => (
              <ProjectMenu key={project.id} project={project} onLeave={onLeave}>
                {(named) => (
                  <RailItem
                    label={project.name}
                    named={named}
                    active={chosen?.id === project.id}
                    waits={waiting.some(({ projectId }) => projectId === project.id)}
                    onPick={() => choose(project.id)}
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-5 shrink-0 place-items-center rounded-md bg-foreground/10 text-xs font-semibold uppercase"
                    >
                      {project.name.charAt(0)}
                    </span>
                  </RailItem>
                )}
              </ProjectMenu>
            ))}
          </SidebarMenu>
        </nav>
      </SidebarContent>
    </Sidebar>
  );
}

function ProjectMenu({
  project,
  onLeave,
  children,
}: {
  project: Project;
  onLeave: (() => void) | undefined;
  children: (named: boolean) => ReactNode;
}) {
  const { t } = useLanguage();
  const openAccount = useOpenAccount();
  const [removing, setRemoving] = useState(false);
  const [named, setNamed] = useState(true);
  return (
    <ContextMenu onOpenChange={(open) => open && setNamed(false)}>
      <ContextMenuTrigger render={<SidebarMenuItem onPointerEnter={() => setNamed(true)} />}>
        {children(named)}
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem
          onClick={() => {
            onLeave?.();
            openAccount("projects", project.id);
          }}
        >
          <PreferencesIcon aria-hidden="true" />
          {t("settings.project")}
        </ContextMenuItem>
        <ContextMenuItem variant="destructive" onClick={() => setRemoving(true)}>
          <TrashIcon aria-hidden="true" />
          {t("project.remove")}
        </ContextMenuItem>
      </ContextMenuContent>
      <RemoveProjectDialog project={project} open={removing} onOpen={setRemoving} />
    </ContextMenu>
  );
}

function RailItem({
  label,
  named = true,
  active,
  waits,
  onPick,
  children,
}: {
  label: string;
  named?: boolean;
  active: boolean;
  waits: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <>
      <SidebarMenuButton
        aria-pressed={active}
        isActive={active}
        tooltip={{ children: label, hidden: false, className: named ? "" : "invisible" }}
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
    </>
  );
}

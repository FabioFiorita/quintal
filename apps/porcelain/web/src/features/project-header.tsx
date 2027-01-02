import { useProjects } from "@porcelain/client";
import { useNavigate } from "@tanstack/react-router";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@quintal/ui/web";
import { LiveNote } from "@/features/live-note.tsx";
import { SidebarButton } from "@/features/sidebar/sidebar-button.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChevronRightIcon, ChevronsUpDownIcon } from "@/ui/icons.ts";

interface InProject {
  readonly projectId: string;
  readonly to: "/projects/$projectId/code";
}

export function ProjectHeader({ title, ...inProject }: InProject & { title: string }) {
  return (
    <header className="flex h-13 shrink-0 items-center gap-1 border-b pr-3 pl-4 undocked:pl-3 titlebar-inset:undocked:pl-21">
      <SidebarButton />
      <ProjectChoice {...inProject} />
      <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-edge" />
      <h1 className="grow shrink-0 pl-1 text-base font-semibold">{title}</h1>
      <LiveNote />
    </header>
  );
}

function ProjectChoice({ projectId, to }: InProject) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const projects = useProjects().data ?? [];
  const name = projects.find(({ id }) => id === projectId)?.name;
  if (projects.length < 2)
    return <p className="truncate text-base text-muted-foreground">{name}</p>;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            aria-label={`${t("project.choose")}: ${name}`}
            className="-ml-2 min-w-0 shrink px-2 text-base font-normal text-muted-foreground"
          />
        }
      >
        <span className="truncate">{name}</span>
        <ChevronsUpDownIcon aria-hidden="true" className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup
          value={projectId}
          onValueChange={(next: string) =>
            void navigate({ to, params: { projectId: next }, search: ({ tab }) => ({ tab }) })
          }
        >
          {projects.map((project) => (
            <DropdownMenuRadioItem key={project.id} value={project.id}>
              {project.name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

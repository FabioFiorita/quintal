import { sampleShowing, useProjects, useSamples } from "@porcelain/client";
import type { SamplesOfProject } from "@porcelain/contracts";
import { useNavigate } from "@tanstack/react-router";
import { LiveNote } from "@/features/live-note.tsx";
import { Loaded } from "@/features/loaded.tsx";
import { SidebarButton } from "@/features/sidebar/sidebar-button.tsx";
import { useWide } from "@/features/topic/panes.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChevronRightIcon, ChevronsUpDownIcon } from "@/ui/icons.ts";
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "@/ui/menu.tsx";
import { Quiet } from "@/ui/notice.tsx";
import { Split } from "@/ui/split.tsx";
import { Chooser } from "./chooser.tsx";
import { useSamplesPlace } from "./place.ts";
import { SampledFile } from "./sampled-file.tsx";

export function SamplesPage() {
  const { projectId } = useSamplesPlace();
  return (
    <div className="flex h-full flex-col">
      <Header />
      <div key={projectId} className="min-h-0 flex-1">
        <Loaded query={useSamples(projectId)}>{(found) => <Workspace found={found} />}</Loaded>
      </div>
    </div>
  );
}

function Header() {
  const { t } = useLanguage();
  return (
    <header className="flex h-13 shrink-0 items-center gap-1 border-b pr-3 pl-4 undocked:pl-3 titlebar-inset:undocked:pl-21">
      <SidebarButton />
      <ProjectChoice />
      <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-edge" />
      <h1 className="flex-1 truncate pl-1 text-base font-semibold">{t("samples.title")}</h1>
      <LiveNote />
    </header>
  );
}

function ProjectChoice() {
  const { t } = useLanguage();
  const { projectId } = useSamplesPlace();
  const navigate = useNavigate();
  const projects = useProjects().data ?? [];
  const name = projects.find(({ id }) => id === projectId)?.name;
  if (projects.length < 2)
    return <p className="truncate text-base text-muted-foreground">{name}</p>;
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            aria-label={`${t("samples.project")}: ${name}`}
            className="-ml-2 min-w-0 px-2 text-base font-normal text-muted-foreground"
          />
        }
      >
        <span className="truncate">{name}</span>
        <ChevronsUpDownIcon aria-hidden="true" className="size-3.5" />
      </MenuTrigger>
      <MenuContent align="start">
        <MenuRadioGroup
          value={projectId}
          onValueChange={(next: string) =>
            void navigate({ to: "/projects/$projectId/samples", params: { projectId: next } })
          }
        >
          {projects.map((project) => (
            <MenuRadioItem key={project.id} value={project.id}>
              {project.name}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

function Workspace({ found }: { found: SamplesOfProject }) {
  const { t } = useLanguage();
  const { area, part, path } = useSamplesPlace();
  const wide = useWide();
  const look = found.looks.find((one) => one.area === area);
  const sample = look && (wide || path) ? sampleShowing(look, part) : undefined;
  const open = sample && { part: sample.part, path: path ?? sample.path };
  const file =
    look && sample && open ? (
      <SampledFile
        key={`${look.lookedAt} ${open.part} ${open.path}`}
        look={look}
        sample={sample}
        path={open.path}
      />
    ) : undefined;
  const chooser = (
    <main className="h-full">
      <Chooser found={found} look={look} open={open} />
    </main>
  );
  if (!wide) return file ? <main className="h-full">{file}</main> : chooser;
  if (!look) return chooser;
  return (
    <Split
      label={t("samples.resize")}
      left={chooser}
      right={
        <aside aria-label={t("proof.title")} className="h-full overflow-hidden">
          {file ?? <Quiet title={t("samples.pick")} />}
        </aside>
      }
    />
  );
}

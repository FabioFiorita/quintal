import { useMachine, useProjects, useTopics } from "@porcelain/client";
import type { ListedTopic, Project } from "@porcelain/contracts";
import { Link, useParams } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useCounts } from "@/features/counts.ts";
import { AddProject } from "@/features/projects/add-project.tsx";
import { ProjectSync } from "@/features/projects/project-sync.tsx";
import { Loaded } from "@/features/loaded.tsx";
import { ThemeMenu } from "@/features/theme-menu.tsx";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { GitPullRequestIcon, PlusIcon, SettingsIcon } from "@/ui/icons.ts";
import { Logo } from "@/ui/logo.tsx";

export function Sidebar({ onOpenTopic, action }: { onOpenTopic?: () => void; action?: ReactNode }) {
  const { t } = useLanguage();
  const [adding, setAdding] = useState(false);
  const { data: topics } = useTopics();
  return (
    <div className="flex h-full flex-col">
      <div
        data-titlebar=""
        className="flex h-13 shrink-0 items-center gap-2 pr-2 pl-4 titlebar-inset:pl-21"
      >
        <Logo className="size-6" />
        <span className="flex-1 font-heading text-base font-semibold">Porcelain</span>
        <IconButton label={t("project.add")} onClick={() => setAdding(true)}>
          <PlusIcon />
        </IconButton>
        {action}
      </div>
      <nav
        aria-label={t("sidebar.title")}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4"
      >
        <Loaded query={useProjects()}>
          {(projects) =>
            projects.length === 0 ? (
              <div className="flex flex-col items-start gap-3 px-2 py-3">
                <p className="text-muted-foreground">{t("sidebar.none")}</p>
                <Button render={<Link to="/welcome" />}>{t("welcome.repository")}</Button>
              </div>
            ) : (
              projects.map((project) => (
                <ProjectTopics
                  key={project.id}
                  project={project}
                  topics={topics?.filter(({ projectId }) => projectId === project.id) ?? []}
                  onOpenTopic={onOpenTopic}
                />
              ))
            )
          }
        </Loaded>
      </nav>
      <Machine onOpen={onOpenTopic} />
      <AddProject open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function ProjectTopics({
  project,
  topics,
  onOpenTopic,
}: {
  project: Project;
  topics: readonly ListedTopic[];
  onOpenTopic: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  return (
    <section aria-label={project.name} className="mb-5">
      <div className="flex items-center gap-2 pr-1 pb-1 pl-2">
        <h2
          className="flex-1 truncate font-sans text-sm font-semibold text-muted-foreground"
          title={project.repoPath}
        >
          {project.name}
        </h2>
        <ProjectSync project={project} quiet />
      </div>
      {topics.length === 0 ? (
        <Link
          to="/welcome"
          search={{ step: "question", project: project.id }}
          className="block rounded-lg px-2 py-1.5 text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
        >
          {t("home.ask")}
        </Link>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {topics.map((topic) => (
            <li key={topic.id}>
              <TopicLink topic={topic} onOpen={onOpenTopic} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TopicLink({
  topic: { id, title, prNumber, claims },
  onOpen,
}: {
  topic: ListedTopic;
  onOpen: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { topicId } = useParams({ strict: false });
  const open = topicId === id;
  const waiting = claims.unchecked + claims.stale;
  const total = waiting + claims.proven + claims.doubt;
  return (
    <Link
      to="/topics/$topicId/$view"
      params={{ topicId: id, view: "explainer" }}
      aria-current={open ? "page" : undefined}
      onClick={onOpen}
      className={`block rounded-lg px-2 py-2 transition-colors ${
        open ? "bg-raised shadow-key" : "hover:bg-hover"
      }`}
    >
      <span className="line-clamp-2 font-medium">{title}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
        {prNumber ? (
          <span className="flex items-center gap-1 font-mono">
            <GitPullRequestIcon aria-hidden="true" className="size-3" />#{prNumber}
          </span>
        ) : null}
        {claims.doubt > 0 ? (
          <span className="text-amber-ink">{counts.doubts(claims.doubt)}</span>
        ) : null}
        {waiting > 0 ? <span>{counts.notChecked(waiting)}</span> : null}
        {total > 0 && waiting + claims.doubt === 0 ? (
          <span className="text-celadon-ink">{t("sidebar.allProven")}</span>
        ) : null}
      </span>
    </Link>
  );
}

function Machine({ onOpen }: { onOpen: (() => void) | undefined }) {
  const { t } = useLanguage();
  const { data: machine } = useMachine();
  return (
    <div className="flex h-13 shrink-0 items-center gap-1 border-t pr-2 pl-4">
      <p className="flex flex-1 flex-col">
        <span className="truncate text-xs font-medium">{machine?.name}</span>
        <span className="truncate text-xs text-muted-foreground">{t("machine.reads")}</span>
      </p>
      <span className="wide:hidden">
        <ThemeMenu />
      </span>
      <IconButton label={t("view.settings")} render={<Link to="/settings" />} onClick={onOpen}>
        <SettingsIcon />
      </IconButton>
    </div>
  );
}

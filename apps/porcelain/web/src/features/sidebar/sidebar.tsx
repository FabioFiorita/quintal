import {
  distinctTitles,
  hasNews,
  isArchived,
  newsMarks,
  reviewFirst,
  useJustArchived,
  waitsForReview,
  useMachine,
  useProjects,
  useTopics,
} from "@porcelain/client";
import type { ListedTopic, Project } from "@porcelain/contracts";
import { Badge } from "@quintal/ui/shadcn/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@quintal/ui/shadcn/collapsible";
import { Kbd } from "@quintal/ui/shadcn/kbd";
import { Link, useParams } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useConnection } from "@/features/connection.ts";
import { useCounts } from "@/features/counts.ts";
import { HandOver } from "@/features/hand-over.tsx";
import { Loaded } from "@/features/loaded.tsx";
import { ThemeMenu } from "@/features/theme-menu.tsx";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { useKept } from "@/ui/hooks/use-kept.ts";
import { AskIcon, ChevronRightIcon, SearchIcon, SettingsIcon } from "@/ui/icons.ts";
import { Logo } from "@/ui/logo.tsx";
import { StatusDot } from "@/ui/status-dot.tsx";
import { ArchivedTopics } from "./archived-topics.tsx";
import { useSidebarFits } from "./dock.ts";
import { useOpenSearch, useSearchKeys } from "./jump.tsx";
import { NewsIcon, TopicRow } from "./topic-row.tsx";

export function Sidebar({ onLeave, action }: { onLeave?: () => void; action?: ReactNode }) {
  const { t } = useLanguage();
  const projects = useProjects();
  const topics = reviewFirst(useTopics().data ?? []);
  return (
    <div className="flex h-full flex-col">
      <div
        data-titlebar=""
        className="flex h-13 shrink-0 items-center gap-2 pr-2.5 pl-4 titlebar-inset:pl-21"
      >
        <Logo className="size-6 titlebar-inset:hidden" />
        <span className="flex-1 font-heading text-base font-semibold titlebar-inset:invisible">
          Porcelain
        </span>
        {action}
      </div>
      <SearchButton onLeave={onLeave} />
      <nav
        aria-label={t("sidebar.title")}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pt-3 pb-4"
      >
        <Loaded query={projects}>
          {(all) => <Projects projects={all} topics={topics} onLeave={onLeave} />}
        </Loaded>
      </nav>
      <Machine onLeave={onLeave} />
    </div>
  );
}

type Leave = { onLeave: (() => void) | undefined };

function SearchButton({ onLeave }: Leave) {
  const { t } = useLanguage();
  const open = useOpenSearch();
  const { text, ariaKeyshortcuts } = useSearchKeys();
  return (
    <div className="shrink-0 px-2.5">
      <button
        type="button"
        aria-keyshortcuts={ariaKeyshortcuts}
        onClick={() => {
          onLeave?.();
          open();
        }}
        className="flex h-8 w-full items-center gap-2 rounded-md border bg-raised/60 pr-1.5 pl-2 text-muted-foreground transition-colors hover:bg-raised hover:text-foreground max-wide:h-10"
      >
        <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="flex-1 truncate text-left">{t("sidebar.search")}</span>
        <Kbd aria-hidden="true" className="bg-pick max-wide:hidden">
          {text}
        </Kbd>
      </button>
    </div>
  );
}

const needsLook = (topic: ListedTopic) =>
  !isArchived(topic) && (waitsForReview(topic) || hasNews(topic));

const shownTopics = ["all", "waiting"] as const;

function Projects({
  projects,
  topics,
  onLeave,
}: Leave & { projects: readonly Project[]; topics: readonly ListedTopic[] }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { topicId } = useParams({ strict: false });
  const fits = useSidebarFits();
  const [shown, show] = useKept("porcelain.sidebar.topics", shownTopics);
  const [justArchived, setJustArchived] = useJustArchived();
  const waiting = topics.filter(needsLook);
  const onlyWaiting = shown === "waiting";
  const current = topics.filter((topic) => !isArchived(topic) || topic.id === justArchived);
  const listed = onlyWaiting
    ? current.filter(
        (topic) => topic.id === topicId || topic.id === justArchived || needsLook(topic),
      )
    : current;
  const inside = projects
    .map((project) => ({
      project,
      topics: listed.filter(({ projectId }) => projectId === project.id),
      archived: onlyWaiting
        ? []
        : topics.filter((topic) => topic.projectId === project.id && !current.includes(topic)),
    }))
    .filter((one) => !onlyWaiting || one.topics.length > 0);
  return (
    <section aria-label={t("sidebar.projects")}>
      <div className="flex h-9 items-center justify-between pr-1 pb-1 pl-2">
        <h2 className="font-sans text-xs font-medium text-muted-foreground">
          {t("sidebar.projects")}
        </h2>
        <div className="flex items-center gap-1">
          {waiting.length > 0 || onlyWaiting ? (
            <button
              type="button"
              aria-pressed={onlyWaiting}
              onClick={() => show(onlyWaiting ? "all" : "waiting")}
              className="flex h-6 items-center gap-1.5 rounded-full border border-edge px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-paper max-wide:h-9 max-wide:px-3.5"
            >
              {t("sidebar.toReview")}
              <span className="tabular-nums opacity-75">{format(waiting.length)}</span>
            </button>
          ) : null}
        </div>
      </div>
      {projects.length === 0 ? (
        <div className="flex flex-col gap-2 px-2 py-1">
          <p className={fits ? "text-muted-foreground" : "font-semibold"}>{t("home.none")}</p>
          {fits ? null : <HandOver />}
        </div>
      ) : null}
      {onlyWaiting && inside.length === 0 ? (
        <p className="px-2 py-1 text-muted-foreground">{t("sidebar.nothingWaits")}</p>
      ) : null}
      <ul className="flex flex-col gap-px">
        {inside.map((one) => (
          <li key={one.project.id}>
            <ProjectTopics
              {...one}
              openAtFirst={
                projects.length === 1 ||
                [...one.topics, ...one.archived].some(
                  (topic) => topic.id === topicId || needsLook(topic),
                )
              }
              staysOpen={onlyWaiting}
              justArchived={justArchived}
              onArchive={setJustArchived}
              onLeave={onLeave}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ProjectTopics({
  project: { id, name, repoPath },
  topics,
  archived,
  openAtFirst,
  staysOpen,
  justArchived,
  onArchive,
  onLeave,
}: Leave & {
  project: Project;
  topics: readonly ListedTopic[];
  archived: readonly ListedTopic[];
  openAtFirst: boolean;
  staysOpen: boolean;
  justArchived: string | undefined;
  onArchive: (topicId: string) => void;
}) {
  const language = useLanguage();
  const { projectId } = useParams({ strict: false });
  const { t } = language;
  const { format } = useCounts();
  const [kept, keep] = useKept(`porcelain.project.${id}`, ["unset", "open", "closed"]);
  const isOpen = staysOpen || (kept === "unset" ? openAtFirst : kept === "open");
  const titles = distinctTitles(topics);
  const folded = isOpen ? [] : newsMarks(language, topics);
  return (
    <Collapsible
      open={isOpen}
      disabled={staysOpen}
      onOpenChange={(next) => keep(next ? "open" : "closed")}
    >
      <div className="flex items-center">
        <CollapsibleTrigger
          title={repoPath}
          className="group flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left transition-colors hover:bg-hover max-wide:h-11"
        >
          <ChevronRightIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-transform group-aria-expanded:rotate-90"
          />
          <span className="flex-1 truncate font-medium">{name}</span>
          {folded.map(({ kind, words }) => (
            <Badge key={kind} className="rounded-md bg-amber-soft px-1.5 text-amber-ink">
              <NewsIcon kind={kind} />
              <span className="sr-only">{words}</span>
            </Badge>
          ))}
          {topics.length > 0 ? (
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {format(topics.length)}
            </span>
          ) : null}
        </CollapsibleTrigger>
        <IconButton
          label={t("ask.about", { project: name })}
          render={<Link to="/projects/$projectId/ask" params={{ projectId: id }} />}
          aria-current={projectId === id ? "page" : undefined}
          onClick={onLeave}
          className="aria-[current=page]:bg-raised aria-[current=page]:text-foreground aria-[current=page]:shadow-key"
        >
          <AskIcon />
        </IconButton>
      </div>
      <CollapsibleContent className="pb-2">
        {topics.length + archived.length === 0 ? (
          <p className="py-1.5 pr-2 pl-8 text-muted-foreground">{t("home.none")}</p>
        ) : (
          <ul className="flex flex-col gap-px pt-px pl-3.5">
            {topics.map((topic) => (
              <li key={topic.id}>
                <TopicRow
                  topic={topic}
                  title={titles.get(topic.id) ?? { shared: "", own: topic.title }}
                  onOpen={onLeave}
                  justArchived={topic.id === justArchived}
                  onArchive={() => onArchive(topic.id)}
                />
              </li>
            ))}
          </ul>
        )}
        {archived.length > 0 ? (
          <ArchivedTopics projectId={id} topics={archived} onOpen={onLeave} />
        ) : null}
      </CollapsibleContent>
    </Collapsible>
  );
}

function Machine({ onLeave }: Leave) {
  const { t } = useLanguage();
  const { data: machine } = useMachine();
  const lost = useConnection() === "lost";
  return (
    <div className="flex h-13 shrink-0 items-center gap-0.5 border-t pr-2.5 pl-4.5">
      <p role="status" className="flex flex-1 items-center gap-2.5">
        <StatusDot tone={lost ? "waiting" : "good"} />
        <span className="truncate">{machine?.name}</span>
        <span className={lost ? "shrink-0 text-xs text-amber-ink" : "sr-only"}>
          {t(lost ? "connection.lost" : "machine.reads")}
        </span>
      </p>
      <ThemeMenu />
      <IconButton label={t("view.settings")} render={<Link to="/settings" />} onClick={onLeave}>
        <SettingsIcon />
      </IconButton>
    </div>
  );
}

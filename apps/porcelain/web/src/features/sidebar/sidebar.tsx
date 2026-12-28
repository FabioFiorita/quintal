import {
  distinctTitles,
  hasNews,
  newsMarks,
  reviewFirst,
  waitsForReview,
  useLiveUpdates,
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
import { useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useCounts } from "@/features/counts.ts";
import { Loaded } from "@/features/loaded.tsx";
import { ThemeMenu } from "@/features/theme-menu.tsx";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { useKept } from "@/ui/hooks/use-kept.ts";
import { ChevronRightIcon, PlusIcon, SearchIcon, SettingsIcon } from "@/ui/icons.ts";
import { Logo } from "@/ui/logo.tsx";
import { StatusDot } from "@/ui/status-dot.tsx";
import { useOpen, useSearchKeys } from "./jump.tsx";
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
  const open = useOpen();
  const { text, ariaKeyshortcuts } = useSearchKeys();
  return (
    <div className="shrink-0 px-2.5">
      <button
        type="button"
        aria-keyshortcuts={ariaKeyshortcuts}
        onClick={() => {
          onLeave?.();
          open("search");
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

const needsLook = (topic: ListedTopic) => waitsForReview(topic) || hasNews(topic);

const shownTopics = ["all", "waiting"] as const;

function Projects({
  projects,
  topics,
  onLeave,
}: Leave & { projects: readonly Project[]; topics: readonly ListedTopic[] }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const open = useOpen();
  const { topicId } = useParams({ strict: false });
  const [shown, show] = useKept("porcelain.sidebar.topics", shownTopics);
  const waiting = topics.filter(needsLook);
  const onlyWaiting = shown === "waiting";
  const listed = onlyWaiting
    ? topics.filter((topic) => topic.id === topicId || needsLook(topic))
    : topics;
  const inside = projects
    .map((project) => ({
      project,
      topics: listed.filter(({ projectId }) => projectId === project.id),
    }))
    .filter((one) => !onlyWaiting || one.topics.length > 0);
  return (
    <section aria-label={t("settings.projects")}>
      <div className="flex h-9 items-center justify-between pr-1 pb-1 pl-2">
        <h2 className="font-sans text-xs font-medium text-muted-foreground">
          {t("settings.projects")}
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
          <IconButton
            label={t("project.add")}
            size="icon-xs"
            onClick={() => {
              onLeave?.();
              open("project");
            }}
          >
            <PlusIcon className="size-4" />
          </IconButton>
        </div>
      </div>
      {projects.length === 0 ? (
        <div className="flex flex-col items-start gap-3 px-2 py-1">
          <p className="text-muted-foreground">{t("sidebar.none")}</p>
          <Button render={<Link to="/welcome" />}>{t("welcome.repository")}</Button>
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
                one.topics.some((topic) => topic.id === topicId || needsLook(topic))
              }
              staysOpen={onlyWaiting}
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
  openAtFirst,
  staysOpen,
  onLeave,
}: Leave & {
  project: Project;
  topics: readonly ListedTopic[];
  openAtFirst: boolean;
  staysOpen: boolean;
}) {
  const language = useLanguage();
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
      <CollapsibleTrigger
        title={repoPath}
        className="group flex h-8 w-full items-center gap-2 rounded-md px-2 text-left transition-colors hover:bg-hover max-wide:h-11"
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
      <CollapsibleContent className="pb-2">
        {topics.length === 0 ? (
          <Link
            to="/welcome"
            search={{ step: "question", project: id }}
            className="flex h-8 items-center rounded-md pr-2 pl-8 text-muted-foreground transition-colors hover:bg-hover hover:text-foreground max-wide:h-11"
          >
            {t("home.ask")}
          </Link>
        ) : (
          <ul className="flex flex-col gap-px pt-px pl-3.5">
            {topics.map((topic) => (
              <li key={topic.id}>
                <TopicRow
                  topic={topic}
                  title={titles.get(topic.id) ?? { shared: "", own: topic.title }}
                  onOpen={onLeave}
                />
              </li>
            ))}
          </ul>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function Machine({ onLeave }: Leave) {
  const { t } = useLanguage();
  const { data: machine } = useMachine();
  const lost = useLiveUpdates(useQueryClient()) === "lost";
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

import {
  isArchived,
  newsMarks,
  topicMark,
  topicTitle,
  useArchive,
  useLabel,
  waitsForReview,
} from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { Link, useParams } from "@tanstack/react-router";
import { useCounts } from "@/features/counts.ts";
import { PullRequestLink, pullRequestColors } from "@/features/pull-request-link.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ContextMenu, ContextMenuTrigger } from "@/ui/context-menu.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";
import { ReviewMenu } from "./review-menu.tsx";

export function ReviewRow({
  topic,
  project,
  justArchived,
  onArchive,
  onOpen,
}: {
  topic: ListedTopic;
  project: string | undefined;
  justArchived: boolean;
  onArchive: () => void;
  onOpen: (() => void) | undefined;
}) {
  const { topicId } = useParams({ strict: false });
  const { id, title } = topic;
  const archive = useArchive(id);
  const label = useLabel(id);
  const open = topicId === id;
  const archived = isArchived(topic);
  const news = useNews(topic);
  const asks = waitsForReview(topic) || news.length > 0;
  const change = () => {
    if (!archived) onArchive();
    archive.mutate(!archived);
  };
  const retry = archive.isError
    ? () => archive.mutate(archive.variables)
    : label.isError
      ? () => label.mutate(label.variables)
      : undefined;
  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={<li />}
        className={`relative flex flex-col gap-0.5 border-b px-4 py-2.5 transition-colors ${open ? "bg-pick" : "hover:bg-hover"}`}
      >
        <From topic={topic} project={project} />
        <Link
          to="/topics/$topicId/review"
          params={{ topicId: id }}
          title={title}
          aria-current={open ? "page" : undefined}
          onClick={onOpen}
          className={`line-clamp-3 pl-6 leading-5 wrap-anywhere after:absolute after:inset-0 ${asks ? "font-medium" : ""}`}
        >
          {topicTitle(topic)}
        </Link>
        <Notes
          topic={topic}
          undo={justArchived && archived ? change : undefined}
          retry={retry}
          working={archive.isPending || label.isPending}
          onOpen={onOpen}
        />
      </ContextMenuTrigger>
      <ReviewMenu topic={topic} onArchive={change} onLabel={label.mutate} />
    </ContextMenu>
  );
}

const useNews = (topic: ListedTopic) => newsMarks(useLanguage(), [topic]);

function From({ topic, project }: { topic: ListedTopic; project: string | undefined }) {
  const { t } = useLanguage();
  const { prNumber, branch, merged } = topic;
  return (
    <div className="flex h-5 items-center gap-2 text-xs text-muted-foreground max-wide:h-7">
      <TopicMark topic={topic} />
      {project ? <span className="truncate">{project}</span> : null}
      {prNumber ? (
        <PullRequestLink
          topic={topic}
          merged={merged}
          className={`relative z-1 h-6 px-1 max-wide:h-9 ${project ? "-mr-1 ml-auto" : "-ml-1"}`}
        />
      ) : branch ? (
        <span
          title={merged ? t("pullRequest.merged") : undefined}
          className={`truncate font-mono ${project ? "ml-auto max-w-1/2" : ""} ${merged ? pullRequestColors.merged : ""}`}
        >
          {branch}
          {merged ? <span className="sr-only">{t("pullRequest.merged")}</span> : null}
        </span>
      ) : null}
    </div>
  );
}

function Notes({
  topic,
  undo,
  retry,
  working,
  onOpen,
}: {
  topic: ListedTopic;
  undo: (() => void) | undefined;
  retry: (() => void) | undefined;
  working: boolean;
  onOpen: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const { id, title, labels } = topic;
  const states = useStates(topic, undo !== undefined);
  const press = retry ?? undo;
  const does = t(retry ? "app.retry" : "archive.undo");
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-6 text-xs text-muted-foreground">
      {useNews(topic).map(({ kind, first, words }) => (
        <Link
          key={kind}
          to="/topics/$topicId/review"
          params={{ topicId: id }}
          search={{ comment: first }}
          aria-label={`${words}: ${title}`}
          onClick={onOpen}
          className="relative z-1 font-medium text-amber-ink underline-offset-2 hover:underline max-wide:py-2"
        >
          {words}
        </Link>
      ))}
      {states.map(({ words, asks }) => (
        <span key={words} className={`max-wide:py-2 ${asks ? "font-medium text-amber-ink" : ""}`}>
          {words}
        </span>
      ))}
      {labels.length > 0 ? (
        <ul aria-label={t("labels.title")} className="flex flex-wrap gap-1 py-0.5">
          {labels.map((label) => (
            <li key={label} className="max-w-40 truncate rounded-md bg-pick px-1.5 text-foreground">
              {label}
            </li>
          ))}
        </ul>
      ) : null}
      {retry ? (
        <span role="status" className="text-amber-ink">
          {t("app.notSaved")}
        </span>
      ) : null}
      {press ? (
        <Button
          compact
          loading={working}
          aria-label={`${does}: ${title}`}
          onClick={press}
          className="relative z-1 my-0.5 ml-auto text-xs text-foreground"
        >
          {does}
        </Button>
      ) : null}
    </div>
  );
}

export function TopicMark({ topic }: { topic: ListedTopic }) {
  const mark = topicMark(topic);
  return (
    <span aria-hidden="true" className="size-4 shrink-0">
      {mark ? <StatusMark mark={mark} /> : null}
    </span>
  );
}

function useStates(topic: ListedTopic, undoes: boolean) {
  const { claims, merged, draft } = topic;
  const { t } = useLanguage();
  const counts = useCounts();
  const waiting = claims.unchecked + claims.stale;
  const calm = (words: string) => [{ words, asks: false }];
  if (undoes) return calm(t("archive.done"));
  return [
    ...(claims.doubt > 0 ? [{ words: counts.marks("doubt", claims.doubt), asks: true }] : []),
    ...(waiting > 0 ? calm(counts.notChecked(waiting)) : []),
    ...(topicMark(topic) === "proven" ? calm(t("sidebar.allProven")) : []),
    ...(draft && !merged && !isArchived(topic) ? calm(t("sidebar.draft")) : []),
  ];
}

import { isArchived, newsMarks, topicMark, topicTitle, waitsForReview } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { Link, useParams } from "@tanstack/react-router";
import { ArchiveButton } from "@/features/archive-button.tsx";
import { useCounts } from "@/features/counts.ts";
import { PullRequestLink } from "@/features/pull-request-link.tsx";
import { useLanguage } from "@/language.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";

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
  const language = useLanguage();
  const { topicId } = useParams({ strict: false });
  const { id, title, prNumber, branch } = topic;
  const open = topicId === id;
  const undoes = justArchived && isArchived(topic);
  const news = newsMarks(language, [topic]);
  const states = useStates(topic, undoes);
  return (
    <li
      className={`group/row relative flex flex-col gap-0.5 border-b px-4 py-2.5 transition-colors ${open ? "bg-pick" : "hover:bg-hover"}`}
    >
      <div className="flex h-5 items-center gap-2 text-xs text-muted-foreground max-wide:h-7">
        <TopicMark topic={topic} />
        {project ? <span className="truncate">{project}</span> : null}
        {prNumber ? (
          <PullRequestLink
            topic={topic}
            className={`relative z-1 h-6 px-1 max-wide:h-9 ${project ? "-mr-1 ml-auto" : "-ml-1"}`}
          />
        ) : branch ? (
          <span className={`truncate font-mono ${project ? "ml-auto max-w-1/2" : ""}`}>
            {branch}
          </span>
        ) : null}
      </div>
      <Link
        to="/topics/$topicId/review"
        params={{ topicId: id }}
        title={title}
        aria-current={open ? "page" : undefined}
        onClick={onOpen}
        className={`line-clamp-3 pl-6 leading-5 wrap-anywhere after:absolute after:inset-0 ${waitsForReview(topic) || news.length > 0 ? "font-medium" : ""}`}
      >
        {topicTitle(topic)}
      </Link>
      <p className="flex flex-wrap items-center gap-x-3 pl-6 text-xs text-muted-foreground hover-none:min-h-7 hover-none:pr-10">
        {news.map(({ kind, first, words }) => (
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
      </p>
      <div className="absolute right-2 bottom-1.5 z-1">
        <ArchiveButton
          topic={topic}
          words={undoes ? "archive.undo" : undefined}
          onArchive={onArchive}
          className="size-7 hover-none:size-9 hover-ready:bg-raised hover-ready:opacity-0 hover-ready:shadow-key hover-ready:group-hover/row:opacity-100 hover-ready:focus-visible:opacity-100"
        />
      </div>
    </li>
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
    ...(isArchived(topic)
      ? []
      : merged
        ? calm(t("archive.merged"))
        : draft
          ? calm(t("sidebar.draft"))
          : []),
  ];
}

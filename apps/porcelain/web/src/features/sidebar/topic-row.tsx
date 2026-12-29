import { isArchived, newsMarks, topicMark, waitsForReview } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { Badge } from "@quintal/ui/shadcn/badge";
import { Link, useParams } from "@tanstack/react-router";
import { ArchiveButton } from "@/features/archive-button.tsx";
import { useCounts } from "@/features/counts.ts";
import { PullRequestLink } from "@/features/pull-request-link.tsx";
import { useLanguage } from "@/language.tsx";
import { CircleAlertIcon, MessageIcon } from "@/ui/icons.ts";
import { StatusMark } from "@/ui/status-mark.tsx";

const mostShared = 12;

export function TopicRow({
  topic,
  title: { shared, own },
  onOpen,
  justArchived: offersUndo,
  onArchive,
}: {
  topic: ListedTopic;
  title: { shared: string; own: string };
  onOpen: (() => void) | undefined;
  justArchived?: boolean | undefined;
  onArchive?: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const { topicId } = useParams({ strict: false });
  const { id, title, prNumber, branch, merged, draft } = topic;
  const justArchived = offersUndo === true && isArchived(topic);
  const open = topicId === id;
  const state = useTopicState(topic);
  const look = open
    ? "bg-raised font-medium shadow-key"
    : waitsForReview(topic)
      ? "font-medium hover:bg-hover"
      : "text-muted-foreground hover:bg-hover hover:text-foreground";
  const news = newsMarks(useLanguage(), [topic]);
  const marks = justArchived
    ? (["archive.done"] as const)
    : merged && !isArchived(topic)
      ? (["archive.merged"] as const)
      : draft && !isArchived(topic)
        ? (["sidebar.draft"] as const)
        : [];
  return (
    <div className={`group/row relative rounded-md transition-colors ${look}`}>
      <Link
        to="/topics/$topicId/review"
        params={{ topicId: id }}
        title={title}
        aria-current={open ? "page" : undefined}
        onClick={onOpen}
        className="flex items-start gap-2 rounded-md px-2 pt-1.5 leading-5 after:absolute after:inset-0 max-wide:pt-3"
      >
        <TopicMark topic={topic} />
        <span className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">
          {shared ? (
            <span className="font-normal text-muted-foreground">
              {shared.length > mostShared ? `${shared.slice(0, mostShared)}…` : shared}{" "}
            </span>
          ) : null}
          {own}
        </span>
      </Link>
      <div className="flex min-h-8 items-center gap-2 pr-0.5 pl-7 text-xs font-normal text-muted-foreground max-wide:min-h-11">
        {prNumber ? (
          <PullRequestLink topic={topic} className="relative h-6 px-1 max-wide:h-9" />
        ) : branch ? (
          <span className="truncate pl-1 font-mono">{branch}</span>
        ) : null}
        {state ? <span className="truncate">{state}</span> : null}
        {marks.map((mark) => (
          <Badge key={mark} variant="outline" className="rounded-md font-normal">
            {t(mark)}
          </Badge>
        ))}
        <ArchiveButton
          topic={topic}
          words={justArchived ? "archive.undo" : undefined}
          onArchive={onArchive}
          className="relative ml-auto size-7 hover-none:size-9 hover-ready:opacity-0 hover-ready:group-focus-within/row:opacity-100 hover-ready:group-hover/row:opacity-100"
        />
      </div>
      {news.length > 0 ? (
        <p className="relative flex w-fit flex-wrap gap-1.5 pr-2 pb-2 pl-8">
          {news.map(({ kind, first, words }) => (
            <Badge
              key={kind}
              render={
                <Link
                  to="/topics/$topicId/review"
                  params={{ topicId: id }}
                  search={{ comment: first }}
                  aria-label={`${words}: ${title}`}
                  onClick={onOpen}
                />
              }
              className="rounded-md bg-amber-soft text-amber-ink [a]:hover:bg-amber-mark max-wide:h-9 max-wide:px-3"
            >
              <NewsIcon kind={kind} />
              {words}
            </Badge>
          ))}
        </p>
      ) : null}
    </div>
  );
}

export function NewsIcon({ kind }: { kind: "asked" | "answered" | "failed" }) {
  const Icon = kind === "failed" ? CircleAlertIcon : MessageIcon;
  return <Icon aria-hidden="true" />;
}

export function TopicMark({ topic }: { topic: ListedTopic }) {
  const mark = topicMark(topic);
  return (
    <span aria-hidden="true" className="mt-0.5 grid size-4 shrink-0 place-items-center">
      {mark ? <StatusMark mark={mark} /> : <span className="size-1.5 rounded-full bg-edge" />}
    </span>
  );
}

function useTopicState(topic: ListedTopic) {
  const { claims } = topic;
  const { t } = useLanguage();
  const counts = useCounts();
  const waiting = claims.unchecked + claims.stale;
  const parts = [
    ...(claims.doubt > 0 ? [counts.marks("doubt", claims.doubt)] : []),
    ...(waiting > 0 ? [counts.notChecked(waiting)] : []),
  ];
  if (parts.length > 0) return parts.join(", ");
  return topicMark(topic) === "proven" ? t("sidebar.allProven") : undefined;
}

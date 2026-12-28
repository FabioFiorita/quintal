import { topicMark, waitsForReview } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { Tooltip, TooltipContent, TooltipTrigger } from "@quintal/ui/shadcn/tooltip";
import { Link, useParams } from "@tanstack/react-router";
import { useCounts } from "@/features/counts.ts";
import { useLanguage } from "@/language.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";

const mostShared = 12;

export function TopicRow({
  topic,
  title: { shared, own },
  onOpen,
}: {
  topic: ListedTopic;
  title: { shared: string; own: string };
  onOpen: (() => void) | undefined;
}) {
  const { topicId } = useParams({ strict: false });
  const { id, title, prNumber } = topic;
  const open = topicId === id;
  const state = useTopicState(topic);
  const look = open
    ? "bg-raised font-medium shadow-key"
    : waitsForReview(topic)
      ? "font-medium hover:bg-hover"
      : "text-muted-foreground hover:bg-hover hover:text-foreground";
  return (
    <Tooltip delay={600}>
      <TooltipTrigger
        render={
          <Link
            to="/topics/$topicId/$view"
            params={{ topicId: id, view: "review" }}
            aria-current={open ? "page" : undefined}
            onClick={onOpen}
            className={`flex items-start gap-2 rounded-md px-2 py-1.5 leading-5 transition-colors max-wide:py-3 ${look}`}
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
            {state ? <span className="sr-only">{state}</span> : null}
            {prNumber ? (
              <span className="shrink-0 font-mono text-xs leading-5 font-normal text-muted-foreground">
                #{prNumber}
              </span>
            ) : null}
          </Link>
        }
      />
      <TooltipContent side="right" sideOffset={8} className="flex-col items-start gap-0.5 py-2">
        <span className="font-medium text-pretty">{title}</span>
        {state ? <span className="opacity-70">{state}</span> : null}
      </TooltipContent>
    </Tooltip>
  );
}

export function TopicMark({ topic }: { topic: ListedTopic }) {
  const mark = topicMark(topic);
  return (
    <span aria-hidden="true" className="mt-0.5 grid size-4 shrink-0 place-items-center">
      {mark ? <StatusMark mark={mark} /> : <span className="size-1.5 rounded-full bg-edge" />}
    </span>
  );
}

function useTopicState({ claims }: ListedTopic) {
  const { t } = useLanguage();
  const counts = useCounts();
  const waiting = claims.unchecked + claims.stale;
  const parts = [
    ...(claims.doubt > 0 ? [counts.marks("doubt", claims.doubt)] : []),
    ...(waiting > 0 ? [counts.notChecked(waiting)] : []),
  ];
  if (parts.length > 0) return parts.join(", ");
  return claims.proven > 0 ? t("sidebar.allProven") : undefined;
}

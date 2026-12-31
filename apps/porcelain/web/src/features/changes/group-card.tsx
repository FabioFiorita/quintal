import {
  commentsOnGroup,
  describeGroup,
  type FileGroup,
  targetOnGroup,
  useComments,
} from "@porcelain/client";
import { useState } from "react";
import { Discussion } from "@/features/comments/discussion.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { CheckIcon, MessageIcon } from "@/ui/icons.ts";
import { GroupMarks } from "./group-marks.tsx";
import { GroupPart } from "./group-part.tsx";
import type { Review } from "./use-review.ts";

export function GroupCard({
  group,
  leads,
  review,
}: {
  group: FileGroup;
  leads: boolean;
  review: Review;
}) {
  const language = useLanguage();
  const { t } = language;
  const { title, summary, facts, state, parts, done } = describeGroup(language, group);
  const [writing, setWriting] = useState(false);
  const comments = commentsOnGroup(useComments(usePlace().topicId), group);
  const write = { disabled: writing, onClick: () => setWriting(true) };
  return (
    <section
      aria-label={title}
      className={
        done
          ? "rounded-xl border border-transparent bg-sunk p-1.5"
          : "rounded-xl border bg-raised p-1.5 shadow-key"
      }
    >
      <div className={`flex items-start gap-2.5 pr-2 pl-3 ${done ? "py-1" : "pt-2 pb-2"}`}>
        {done ? (
          <CheckIcon aria-hidden="true" className="mt-1.5 size-4 shrink-0 text-celadon-ink" />
        ) : null}
        <div className="flex-1">
          <h2
            className={`text-pretty wrap-anywhere ${review.byChange ? "text-base/6 font-semibold" : "font-mono text-xs/6 font-medium"} ${done ? "pt-0.5 text-muted-foreground" : ""}`}
          >
            {title}
          </h2>
          {summary ? (
            <p className="mt-0.5 text-pretty whitespace-pre-line text-muted-foreground">
              {summary}
            </p>
          ) : null}
          {facts.length > 0 ? (
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs/5 text-muted-foreground tabular-nums">
              {facts.map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
            </p>
          ) : null}
          <GroupMarks
            files={group.every}
            evidence={review.attachedTo(group.key)}
            comments={comments}
          />
        </div>
        {done ? (
          <div className="flex shrink-0">
            <IconButton label={t("comment.start")} className="size-7" {...write}>
              <MessageIcon />
            </IconButton>
            <Button
              compact
              variant="ghost"
              onClick={() => review.mark(group.every, false)}
              className="text-muted-foreground"
            >
              {t("changes.unmark")}
            </Button>
          </div>
        ) : null}
      </div>
      {parts.map((part) => (
        <GroupPart key={part.key} part={part} review={review} />
      ))}
      {writing || comments.length > 0 ? (
        <div className="px-3 py-2.5">
          <Discussion
            comments={comments}
            target={targetOnGroup(group)}
            draft={`group ${group.title}`}
            writing={writing}
            onWriting={setWriting}
          />
        </div>
      ) : null}
      {done ? null : (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-border/60 pt-1.5 pr-1 pl-3">
          <p className="text-xs text-muted-foreground tabular-nums">{state}</p>
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            <Button compact {...write}>
              <MessageIcon aria-hidden="true" />
              {t("comment.start")}
            </Button>
            <Button
              compact
              variant={leads ? "default" : "outline"}
              onClick={() => review.finish(group)}
            >
              <CheckIcon aria-hidden="true" />
              {t("changes.group.mark")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

import { commentsIn, describeGroup, type FileGroup } from "@porcelain/client";
import { useComments } from "@/features/comments/use-comments.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CheckIcon } from "@/ui/icons.ts";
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
  const attached = review.attachedTo(group.key);
  const comments = commentsIn(useComments(), group.every, attached);
  const { title, summary, state, parts, done } = describeGroup(language, group);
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
          {summary ? <p className="mt-0.5 text-pretty text-muted-foreground">{summary}</p> : null}
          <GroupMarks attached={attached} comments={comments} files={group.every} />
        </div>
        {done ? (
          <Button
            compact
            variant="ghost"
            onClick={() => review.mark(group.every, false)}
            className="text-muted-foreground"
          >
            {t("changes.unmark")}
          </Button>
        ) : null}
      </div>
      {parts.map((part) => (
        <GroupPart key={part.key} part={part} review={review} />
      ))}
      {done ? null : (
        <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-border/60 pt-1.5 pr-1 pl-3">
          <p className="text-xs text-muted-foreground tabular-nums">{state}</p>
          <Button
            compact
            variant={leads ? "default" : "outline"}
            onClick={() => review.finish(group)}
          >
            <CheckIcon aria-hidden="true" />
            {t("changes.group.mark")}
          </Button>
        </div>
      )}
    </section>
  );
}

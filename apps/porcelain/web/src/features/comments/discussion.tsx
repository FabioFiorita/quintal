import type { Comment, CommentTarget } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { MessageIcon } from "@/ui/icons.ts";
import { Composer } from "./composer.tsx";
import { CommentThread } from "./thread.tsx";

export function Discussion({
  comments,
  target,
  draft,
  writing,
  onWriting,
  ask,
  hint,
  headed,
}: {
  comments: readonly Comment[];
  target: CommentTarget;
  draft: string;
  writing: boolean;
  onWriting: (writing: boolean) => void;
  ask?: string | undefined;
  hint?: ReactNode;
  headed?: (comment: Comment) => ReactNode;
}) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  if (comments.length === 0 && !writing && !ask) return null;
  return (
    <section aria-label={t("comment.all")} className="flex flex-col items-start gap-4 *:w-full">
      {comments.map((comment) => (
        <CommentThread key={comment.id} comment={comment}>
          {headed?.(comment)}
        </CommentThread>
      ))}
      {writing ? (
        <Composer about={{ target }} draft={`${topicId} ${draft}`} onClose={() => onWriting(false)}>
          {hint}
        </Composer>
      ) : ask ? (
        <Button onClick={() => onWriting(true)} className="w-fit!">
          <MessageIcon aria-hidden="true" />
          {ask}
        </Button>
      ) : null}
    </section>
  );
}

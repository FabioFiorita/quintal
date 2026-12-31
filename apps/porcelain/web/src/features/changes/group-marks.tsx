import { type CommentMark, groupMarks, placeOfComment, useCommentMarks } from "@porcelain/client";
import type { ChangedFile, Comment, Evidence } from "@porcelain/contracts";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Badge } from "@/ui/badge.tsx";
import { ImageIcon, MessageIcon, PlayIcon, TimerIcon } from "@/ui/icons.ts";

const icons = { video: PlayIcon, picture: ImageIcon, metric: TimerIcon };

export function GroupMarks({
  files,
  evidence,
  comments,
}: {
  files: readonly ChangedFile[];
  evidence: readonly Evidence[];
  comments?: readonly Comment[];
}) {
  const { topicId, place, show, pick } = usePlace();
  const language = useLanguage();
  const marks = groupMarks(language, evidence);
  const said = useCommentMarks(language, topicId, files, evidence, comments);
  const read = (comment: Comment) => {
    const at = placeOfComment(comment, files);
    if (at) show({ comment: comment.id, ...at });
    else pick({ ...place, comment: comment.id });
  };
  const open = shownIn(place) === "evidence" ? place.evidence : undefined;
  if (marks.length + said.length === 0) return null;
  return (
    <p className="mt-1.5 flex flex-wrap gap-1.5">
      {marks.map(({ kind, words, ids, first }) => {
        const Icon = icons[kind];
        return (
          <Badge
            key={kind}
            tone="quiet"
            selected={open !== undefined && ids.includes(open)}
            onClick={() => show({ evidence: first })}
          >
            <Icon aria-hidden="true" className="size-3.5" />
            {words}
          </Badge>
        );
      })}
      {said.map(({ kind, ids, words, first }) => (
        <Badge
          key={kind}
          tone={commentTones[kind]}
          selected={place.comment !== undefined && ids.includes(place.comment)}
          onClick={() => read(first)}
        >
          <MessageIcon aria-hidden="true" className="size-3.5" />
          {words}
        </Badge>
      ))}
    </p>
  );
}

const commentTones = {
  asked: "amber",
  answered: "amber",
  unsent: "amber",
  open: "quiet",
} as const satisfies Record<CommentMark["kind"], string>;

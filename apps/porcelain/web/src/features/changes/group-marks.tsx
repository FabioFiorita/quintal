import {
  type Attached,
  type CommentMark,
  type GroupMark,
  groupMarks,
  placeOfComment,
  useCommentMarks,
} from "@porcelain/client";
import type { ChangedFile, Comment } from "@porcelain/contracts";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Badge } from "@/ui/badge.tsx";
import { ImageIcon, MessageIcon, PlayIcon, TimerIcon } from "@/ui/icons.ts";
import { StatusMark } from "@/ui/status-mark.tsx";

const icons = { video: PlayIcon, picture: ImageIcon, metric: TimerIcon };

export function GroupMarks({
  files,
  attached,
  comments,
}: {
  files: readonly ChangedFile[];
  attached: Attached;
  comments?: readonly Comment[];
}) {
  const { topicId, place, show, pick } = usePlace();
  const language = useLanguage();
  const marks = groupMarks(language, attached);
  const said = useCommentMarks(language, topicId, files, attached, comments);
  const shows = shownIn(place);
  const read = (comment: Comment) => {
    const at = placeOfComment(comment, files);
    if (at) show({ comment: comment.id, ...at });
    else pick({ ...place, comment: comment.id });
  };
  const open = shows === "claim" || shows === "evidence" ? place[shows] : undefined;
  if (marks.length + said.length === 0) return null;
  return (
    <p className="mt-1.5 flex flex-wrap gap-1.5">
      {marks.map(({ kind, asks, words, ids, target }) => (
        <Badge
          key={kind}
          tone={asks ? "amber" : "quiet"}
          selected={open !== undefined && ids.includes(open)}
          onClick={() => show(target)}
        >
          <MarkIcon kind={kind} />
          {words}
        </Badge>
      ))}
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
  answered: "amber",
  unsent: "amber",
  open: "quiet",
} as const satisfies Record<CommentMark["kind"], string>;

function MarkIcon({ kind }: Pick<GroupMark, "kind">) {
  if (kind === "video" || kind === "picture" || kind === "metric") {
    const Icon = icons[kind];
    return <Icon aria-hidden="true" className="size-3.5" />;
  }
  return <StatusMark mark={kind} className="size-3.5" />;
}

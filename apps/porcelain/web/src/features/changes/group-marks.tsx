import {
  type Attached,
  type CommentMark,
  commentMarks,
  type GroupMark,
  groupMarks,
  useCommentsBeingSent,
} from "@porcelain/client";
import type { ChangedFile, Comment } from "@porcelain/contracts";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Badge } from "@/ui/badge.tsx";
import { ImageIcon, MessageIcon, PlayIcon, TimerIcon } from "@/ui/icons.ts";
import { StatusMark } from "@/ui/status-mark.tsx";

const icons = { video: PlayIcon, picture: ImageIcon, metric: TimerIcon };

export function GroupMarks({
  attached,
  comments,
  files,
}: {
  attached: Attached;
  comments: readonly Comment[];
  files: readonly ChangedFile[];
}) {
  const { topicId, place, show } = usePlace();
  const language = useLanguage();
  const marks = groupMarks(language, attached);
  const said = commentMarks(language, comments, useCommentsBeingSent(topicId));
  const shows = shownIn(place);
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
          onClick={() => show(placeOfComment(first, files))}
        >
          <MessageIcon aria-hidden="true" className="size-3.5" />
          {words}
        </Badge>
      ))}
    </p>
  );
}

function placeOfComment({ id, target }: Comment, files: readonly ChangedFile[]) {
  if (target.on === "lines") {
    const file = files.find(({ path, oldPath }) => [path, oldPath].includes(target.path));
    return { comment: id, path: file?.path ?? target.path };
  }
  if (target.on === "claim") return { comment: id, claim: target.claimId };
  return { comment: id, ...(target.on === "evidence" ? { evidence: target.evidenceId } : {}) };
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

import {
  type Attached,
  breaksIn,
  type CommentMark,
  type GroupMark,
  groupMarks,
  placeOfComment,
  useCommentMarks,
} from "@porcelain/client";
import type { ChangedFile, Changes, Comment } from "@porcelain/contracts";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@quintal/ui/shadcn/collapsible";
import { useState } from "react";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Badge } from "@/ui/badge.tsx";
import { FlaskConicalIcon, ImageIcon, MessageIcon, PlayIcon, TimerIcon } from "@/ui/icons.ts";
import { Row } from "@/ui/row.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";

const icons = { video: PlayIcon, picture: ImageIcon, metric: TimerIcon };

export function GroupMarks({
  files,
  attached,
  comments,
  breaks,
}: {
  files: readonly ChangedFile[];
  attached: Attached;
  comments?: readonly Comment[];
  breaks?: Changes["breaks"] | undefined;
}) {
  const { topicId, place, show } = usePlace();
  const language = useLanguage();
  const marks = groupMarks(language, attached);
  const said = useCommentMarks(language, topicId, files, attached, comments);
  const tried = breaksIn(language, breaks, files);
  const [isOpen, setOpen] = useState(false);
  const shows = shownIn(place);
  const open = shows === "claim" || shows === "evidence" ? place[shows] : undefined;
  if (marks.length + said.length === 0 && !tried) return null;
  return (
    <Collapsible open={isOpen} onOpenChange={setOpen}>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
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
            onClick={() => show({ comment: first.id, ...placeOfComment(first, files) })}
          >
            <MessageIcon aria-hidden="true" className="size-3.5" />
            {words}
          </Badge>
        ))}
        {tried && tried.unnoticed.length > 0 ? (
          <CollapsibleTrigger render={<Badge tone="quiet" selected={isOpen} />}>
            <FlaskConicalIcon aria-hidden="true" className="size-3.5" />
            {tried.words}
          </CollapsibleTrigger>
        ) : tried ? (
          <span className="flex h-6 items-center gap-1.5 px-1 text-xs text-muted-foreground tabular-nums">
            <FlaskConicalIcon aria-hidden="true" className="size-3.5" />
            {tried.words}
          </span>
        ) : null}
      </div>
      {tried ? (
        <CollapsibleContent className="-mr-2 -ml-3 pt-1.5">
          <p className="px-3 pb-1 text-xs text-pretty text-muted-foreground">
            {language.t("breaks.explained")}
          </p>
          {tried.unnoticed.map(({ text, path, line }) => (
            <Row
              key={`${path} ${line} ${text}`}
              selected={place.path === path && place.from === line}
              onClick={() => show({ path, from: line })}
              className="py-1.5"
            >
              <span className="text-pretty">{text}</span>
            </Row>
          ))}
        </CollapsibleContent>
      ) : null}
    </Collapsible>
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

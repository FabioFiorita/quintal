import type { ChangedFile, ChangeScope, TopicDetail } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { Attached } from "./attach.ts";
import { briefingOf } from "./briefing.ts";
import { commentsElsewhere, commentsOnBrief } from "./comments.ts";

export function wholeChange(
  t: Translate,
  detail: TopicDetail,
  review: {
    readonly scope: ChangeScope;
    readonly changed: readonly ChangedFile[];
    readonly attachedTo: (key: string | undefined) => Attached;
  },
) {
  const { comments } = detail;
  const onBrief = commentsOnBrief(comments, briefingOf(t, detail)?.page.kind);
  return {
    attached: review.attachedTo(undefined),
    onBrief,
    elsewhere: commentsElsewhere(comments, review.changed, detail).filter(
      (comment) =>
        !onBrief.includes(comment) && (comment.target.on !== "lines" || review.scope === "topic"),
    ),
  };
}

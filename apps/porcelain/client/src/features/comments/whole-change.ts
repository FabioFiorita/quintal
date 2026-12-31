import type { ChangedFile, ChangeScope, TopicDetail } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import type { FileGroup } from "../changes/arrange.ts";
import type { Attached } from "../changes/attach.ts";
import { briefingOf } from "../topics/briefing.ts";
import { commentsElsewhere, commentsOnBrief, commentsOnGroup } from "./comments.ts";

export function wholeChange(
  t: Translate,
  detail: TopicDetail,
  review: {
    readonly scope: ChangeScope;
    readonly changed: readonly ChangedFile[];
    readonly groups: readonly FileGroup[];
    readonly attachedTo: (key: string | undefined) => Attached;
  },
) {
  const { comments } = detail;
  const onBrief = commentsOnBrief(comments, briefingOf(t, detail)?.page.kind);
  const shown = new Set([
    ...onBrief,
    ...review.groups.flatMap((group) => commentsOnGroup(comments, group)),
  ]);
  return {
    attached: review.attachedTo(undefined),
    onBrief,
    elsewhere: commentsElsewhere(comments, review.changed, detail).filter(
      (comment) =>
        !shown.has(comment) && (comment.target.on !== "lines" || review.scope === "topic"),
    ),
  };
}

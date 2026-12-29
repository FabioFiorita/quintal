import { type Attached, groupMarks, useCommentMarks } from "@porcelain/client";
import type { ChangedFile, Comment } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Badge, View } from "../../ui/index.ts";
import { useCommentSheet } from "../comments/open-comment.ts";
import { usePlace } from "../topic/place.ts";

const glyphs = {
  doubt: "alert",
  stale: "recheck",
  proven: "claims",
  unchecked: "unchecked",
  video: "play",
  picture: "picture",
  metric: "timer",
} as const;

export function GroupMarks({
  files,
  attached,
  comments,
}: {
  files: readonly ChangedFile[];
  attached: Attached;
  comments?: readonly Comment[];
}) {
  const { topicId, prove } = usePlace();
  const { read } = useCommentSheet();
  const language = useLanguage();
  const marks = groupMarks(language, attached);
  const said = useCommentMarks(language, topicId, files, attached, comments);
  if (marks.length + said.length === 0) return null;
  return (
    <View layout="wrap" gap="small">
      {marks.map(({ kind, asks, words, target }) => (
        <Badge
          key={kind}
          glyph={glyphs[kind]}
          tone={asks ? "amber" : "quiet"}
          label={words}
          onPress={() => prove(target)}
        />
      ))}
      {said.map(({ kind, words, ids }) => (
        <Badge
          key={kind}
          glyph="comment"
          tone={kind === "open" ? "quiet" : "amber"}
          label={words}
          onPress={() => read(topicId, ids)}
        />
      ))}
    </View>
  );
}

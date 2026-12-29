import { type Attached, groupMarks, useCommentMarks } from "@porcelain/client";
import type { ChangedFile, Comment } from "@porcelain/contracts";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Pill } from "../../ui/index.ts";
import { useCommentSheet } from "../comments/open-comment.ts";
import { usePlace } from "../topic/place.ts";

const icons = {
  doubt: "alert",
  stale: "sync",
  proven: "checked",
  unchecked: "unchecked",
  video: "play",
  picture: "image",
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
    <View className="flex-row flex-wrap items-center gap-2">
      {marks.map(({ kind, asks, words, target }) => (
        <Pill
          icon={icons[kind]}
          iconColor={asks ? "accent-amber-ink" : undefined}
          key={kind}
          label={words}
          onPress={() => prove(target)}
        />
      ))}
      {said.map(({ kind, words, ids }) => (
        <Pill
          icon="comment"
          iconColor={kind === "open" ? undefined : "accent-amber-ink"}
          key={kind}
          label={words}
          onPress={() => read(topicId, ids)}
        />
      ))}
    </View>
  );
}

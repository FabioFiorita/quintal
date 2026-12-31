import { groupMarks, useCommentMarks } from "@porcelain/client";
import type { ChangedFile, Comment, Evidence } from "@porcelain/contracts";
import { View } from "react-native";
import { Pill, useLanguage } from "../../ui/index.ts";
import { useCommentSheet } from "../comments/open-comment.ts";
import { usePlace } from "../topic/place.ts";

const icons = { video: "play", picture: "image", metric: "timer" } as const;

export function GroupMarks({
  files,
  evidence,
  comments,
}: {
  files: readonly ChangedFile[];
  evidence: readonly Evidence[];
  comments?: readonly Comment[];
}) {
  const { topicId, prove } = usePlace();
  const { read } = useCommentSheet();
  const language = useLanguage();
  const marks = groupMarks(language, evidence);
  const said = useCommentMarks(language, topicId, files, evidence, comments);
  if (marks.length + said.length === 0) return null;
  return (
    <View className="flex-row flex-wrap items-center gap-2">
      {marks.map(({ kind, words, first }) => (
        <Pill
          icon={icons[kind]}
          key={kind}
          label={words}
          onPress={() => prove({ evidence: first })}
        />
      ))}
      {said.map(({ kind, words, ids }) => (
        <Pill
          icon="comment"
          iconTone={kind === "open" ? undefined : "amber"}
          key={kind}
          label={words}
          onPress={() => read(topicId, ids)}
        />
      ))}
    </View>
  );
}
